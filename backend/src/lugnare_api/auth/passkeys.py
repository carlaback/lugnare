"""Passkeys (WebAuthn) med py_webauthn.

- Registrering kräver inloggning och CSRF-token.
- Inloggning använder upptäckbara nycklar: användaren väljer nyckel i enheten,
  vi frågar inte efter e-post. Det avslöjar alltså inte heller om ett konto finns.
- Användarverifiering (PIN, biometri) krävs, så en passkey räknas som två faktorer.
- Varje utmaning är engångs och gäller i 5 minuter.
"""

import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, update
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    options_to_json,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes
from webauthn.helpers.exceptions import InvalidAuthenticationResponse, InvalidRegistrationResponse
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from ..audit import audit
from ..db import auth_tx
from ..models import Passkey, WebAuthnChallenge
from ..security import ratelimit as rl
from ..security.tokens import keyed_hash
from .deps import Authed, SettingsDep
from .sessions import create_session, set_session_cookie

router = APIRouter(prefix="/api/auth/passkeys", tags=["passkeys"])

CHALLENGE_TTL = timedelta(minutes=5)
FAIL = "Det gick inte att verifiera nyckeln. Försök igen."


class OptionsOut(BaseModel):
    challenge_id: str
    options: dict[str, Any]


class RegisterVerify(BaseModel):
    challenge_id: UUID
    credential: dict[str, Any]
    name: str | None = Field(default=None, max_length=64)


class LoginVerify(BaseModel):
    challenge_id: UUID
    credential: dict[str, Any]


class PasskeyOut(BaseModel):
    id: str
    name: str | None
    created_at: datetime
    last_used_at: datetime | None


async def _take_challenge(challenge_id: UUID, purpose: str, user_id: UUID | None) -> bytes:
    """Hämtar och raderar utmaningen i ett steg, så att den bara kan användas en gång."""
    async with auth_tx() as db:
        challenge = (
            await db.execute(
                delete(WebAuthnChallenge)
                .where(
                    WebAuthnChallenge.id == challenge_id,
                    WebAuthnChallenge.purpose == purpose,
                    WebAuthnChallenge.expires_at > datetime.now(UTC),
                    (WebAuthnChallenge.user_id == user_id)
                    if user_id
                    else WebAuthnChallenge.user_id.is_(None),
                )
                .returning(WebAuthnChallenge.challenge)
            )
        ).scalar_one_or_none()
    if challenge is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, FAIL)
    return challenge


@router.post("/register/options")
async def register_options(session: Authed, settings: SettingsDep) -> OptionsOut:
    async with auth_tx() as db:
        existing = (
            await db.execute(select(Passkey.credential_id).where(Passkey.user_id == session.user_id))
        ).scalars()
        options = generate_registration_options(
            rp_id=settings.passkey_rp_id,
            rp_name=settings.passkey_rp_name,
            user_id=session.user_id.bytes,
            user_name=session.email,
            user_display_name=session.email,
            authenticator_selection=AuthenticatorSelectionCriteria(
                resident_key=ResidentKeyRequirement.REQUIRED,
                user_verification=UserVerificationRequirement.REQUIRED,
            ),
            exclude_credentials=[PublicKeyCredentialDescriptor(id=c) for c in existing],
        )
        challenge = WebAuthnChallenge(
            challenge=options.challenge,
            purpose="register",
            user_id=session.user_id,
            expires_at=datetime.now(UTC) + CHALLENGE_TTL,
        )
        db.add(challenge)
        await db.flush()
    return OptionsOut(challenge_id=str(challenge.id), options=json.loads(options_to_json(options)))


@router.post("/register/verify", status_code=status.HTTP_201_CREATED)
async def register_verify(body: RegisterVerify, session: Authed, settings: SettingsDep) -> PasskeyOut:
    challenge = await _take_challenge(body.challenge_id, "register", session.user_id)
    try:
        verified = verify_registration_response(
            credential=body.credential,
            expected_challenge=challenge,
            expected_rp_id=settings.passkey_rp_id,
            expected_origin=settings.public_url,
            require_user_verification=True,
        )
    except (InvalidRegistrationResponse, ValueError, KeyError, TypeError) as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, FAIL) from exc
    transports = body.credential.get("response", {}).get("transports") or []
    async with auth_tx() as db:
        passkey = Passkey(
            user_id=session.user_id,
            credential_id=verified.credential_id,
            public_key=verified.credential_public_key,
            sign_count=verified.sign_count,
            transports=[str(t)[:16] for t in transports][:8],
            device_type=verified.credential_device_type.value,
            backed_up=verified.credential_backed_up,
            name=body.name,
        )
        db.add(passkey)
        await db.flush()
        await audit(db, "auth.passkey.added", session.user_id)
    return PasskeyOut(id=str(passkey.id), name=passkey.name, created_at=passkey.created_at, last_used_at=None)


@router.post("/login/options")
async def login_options(request: Request, settings: SettingsDep) -> OptionsOut:
    key = settings.pseudonym_key.get_secret_value()
    async with auth_tx() as db:
        if not await rl.allowed(db, rl.PASSKEY_PER_IP, keyed_hash(key, rl.client_ip(request, settings))):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "För många försök. Vänta en stund.")
        options = generate_authentication_options(
            rp_id=settings.passkey_rp_id, user_verification=UserVerificationRequirement.REQUIRED
        )
        challenge = WebAuthnChallenge(
            challenge=options.challenge,
            purpose="authenticate",
            user_id=None,
            expires_at=datetime.now(UTC) + CHALLENGE_TTL,
        )
        db.add(challenge)
        await db.flush()
    return OptionsOut(challenge_id=str(challenge.id), options=json.loads(options_to_json(options)))


@router.post("/login/verify")
async def login_verify(
    body: LoginVerify, request: Request, response: Response, settings: SettingsDep
) -> dict[str, bool]:
    challenge = await _take_challenge(body.challenge_id, "authenticate", None)
    try:
        credential_id = base64url_to_bytes(str(body.credential["rawId"]))
    except (KeyError, ValueError) as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, FAIL) from exc

    async with auth_tx() as db:
        passkey = (
            await db.execute(select(Passkey).where(Passkey.credential_id == credential_id))
        ).scalar_one_or_none()
        verified = None
        if passkey is not None:
            try:
                verified = verify_authentication_response(
                    credential=body.credential,
                    expected_challenge=challenge,
                    expected_rp_id=settings.passkey_rp_id,
                    expected_origin=settings.public_url,
                    credential_public_key=passkey.public_key,
                    credential_current_sign_count=passkey.sign_count,
                    require_user_verification=True,
                )
            except (InvalidAuthenticationResponse, ValueError, KeyError, TypeError):
                verified = None
        if passkey is None or verified is None:
            await audit(db, "auth.login.failed", meta={"method": "passkey"})
            fail = True
        else:
            fail = False
            await db.execute(
                update(Passkey)
                .where(Passkey.id == passkey.id)
                .values(sign_count=verified.new_sign_count, last_used_at=datetime.now(UTC))
            )
            token = await create_session(
                db, settings, passkey.user_id, "passkey", request.cookies.get(settings.session_cookie_name)
            )
            await audit(db, "auth.login", passkey.user_id, {"method": "passkey"})
    if fail:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, FAIL)
    set_session_cookie(response, settings, token)
    return {"ok": True}


@router.get("")
async def list_passkeys(session: Authed) -> list[PasskeyOut]:
    async with auth_tx() as db:
        rows = (
            await db.execute(
                select(Passkey).where(Passkey.user_id == session.user_id).order_by(Passkey.created_at)
            )
        ).scalars()
        return [
            PasskeyOut(id=str(p.id), name=p.name, created_at=p.created_at, last_used_at=p.last_used_at)
            for p in rows
        ]


@router.delete("/{passkey_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_passkey(passkey_id: UUID, session: Authed) -> None:
    async with auth_tx() as db:
        deleted = (
            await db.execute(
                delete(Passkey)
                .where(Passkey.id == passkey_id, Passkey.user_id == session.user_id)
                .returning(Passkey.id)
            )
        ).scalar_one_or_none()
        if deleted is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Hittades inte.")
        await audit(db, "auth.passkey.removed", session.user_id)
