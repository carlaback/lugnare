"""Inloggning med magisk länk, sessionsinfo och utloggning.

Svaret på begäran om länk är alltid detsamma, oavsett om adressen redan har ett
konto. Mejlet skickas i bakgrunden så att svarstiden inte heller avslöjar något.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert

from ..audit import audit
from ..config import get_settings
from ..db import auth_tx
from ..logging import log
from ..mail import Mailer, SmtpMailer, magic_link_email
from ..models import MagicLink, User
from ..security import ratelimit as rl
from ..security.csrf import csrf_token_for
from ..security.tokens import hash_token, keyed_hash, new_token
from .deps import Authed, SettingsDep
from .sessions import clear_session_cookie, create_session, destroy_session, set_session_cookie

router = APIRouter(prefix="/api/auth", tags=["auth"])

GENERIC_FAIL = "Länken är ogiltig eller har gått ut. Be om en ny."


def get_mailer() -> Mailer:
    return SmtpMailer(get_settings())


MailerDep = Annotated[Mailer, Depends(get_mailer)]


class MagicLinkRequest(BaseModel):
    email: EmailStr = Field(max_length=254)


class MagicLinkVerify(BaseModel):
    token: str = Field(min_length=20, max_length=128)


class SessionOut(BaseModel):
    user_id: str
    email: str
    role: str
    auth_method: str
    csrf_token: str
    idle_timeout_minutes: int


async def _send_quietly(mailer: Mailer, to: str, subject: str, body: str) -> None:
    try:
        await mailer.send(to, subject, body)
    except Exception as exc:  # noqa: BLE001 – får aldrig läcka till användaren
        log.error("mail.send_failed", error_type=type(exc).__name__)


@router.post("/magic-link", status_code=status.HTTP_202_ACCEPTED)
async def request_magic_link(
    body: MagicLinkRequest,
    request: Request,
    background: BackgroundTasks,
    settings: SettingsDep,
    mailer: MailerDep,
) -> dict[str, bool]:
    email = body.email.strip().lower()
    key = settings.pseudonym_key.get_secret_value()
    ip = rl.client_ip(request, settings)
    async with auth_tx() as db:
        if not await rl.allowed(db, rl.MAGIC_LINK_PER_IP, keyed_hash(key, ip)):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "För många försök. Vänta en stund.")
        # Per e-post: svara likadant men skicka inget, så att ingen kan översvämma en inkorg.
        if not await rl.allowed(db, rl.MAGIC_LINK_PER_EMAIL, keyed_hash(key, email)):
            return {"ok": True}
        token = new_token()
        db.add(
            MagicLink(
                token_hash=hash_token(token),
                email=email,
                expires_at=datetime.now(UTC) + timedelta(minutes=settings.magic_link_ttl_minutes),
            )
        )
        await audit(db, "auth.magic_link.requested")
    # Token ligger i fragmentet (#) så att den aldrig skickas till en server eller hamnar i loggar.
    link = f"{settings.public_url}/logga-in/verifiera#token={token}"
    subject, text = magic_link_email(link, settings.magic_link_ttl_minutes)
    background.add_task(_send_quietly, mailer, email, subject, text)
    return {"ok": True}


@router.post("/magic-link/verify")
async def verify_magic_link(
    body: MagicLinkVerify, request: Request, response: Response, settings: SettingsDep
) -> dict[str, bool]:
    key = settings.pseudonym_key.get_secret_value()
    ip_key = keyed_hash(key, rl.client_ip(request, settings))
    async with auth_tx() as db:
        if not await rl.allowed(db, rl.VERIFY_PER_IP, ip_key):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "För många försök. Vänta en stund.")
        now = datetime.now(UTC)
        # Markera länken som använd i samma sats som den hämtas: en länk kan bara användas en gång.
        email = (
            await db.execute(
                update(MagicLink)
                .where(
                    MagicLink.token_hash == hash_token(body.token),
                    MagicLink.used_at.is_(None),
                    MagicLink.expires_at > now,
                )
                .values(used_at=now)
                .returning(MagicLink.email)
            )
        ).scalar_one_or_none()
        if email is None:
            failures = await rl.hit(db, rl.VERIFY_FAILURES_PER_IP, ip_key)
            await audit(db, "auth.login.failed", meta={"method": "magic_link"})
    if email is None:
        await rl.slow_down(failures)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, GENERIC_FAIL)

    async with auth_tx() as db:
        await db.execute(insert(User).values(email=email).on_conflict_do_nothing(index_elements=["email"]))
        user_id = (await db.execute(select(User.id).where(User.email == email))).scalar_one()
        token = await create_session(
            db, settings, user_id, "magic_link", request.cookies.get(settings.session_cookie_name)
        )
        await audit(db, "auth.login", user_id, {"method": "magic_link"})
    set_session_cookie(response, settings, token)
    return {"ok": True}


@router.get("/session")
async def get_session(session: Authed, settings: SettingsDep) -> SessionOut:
    return SessionOut(
        user_id=str(session.user_id),
        email=session.email,
        role=session.role,
        auth_method=session.auth_method,
        csrf_token=csrf_token_for(settings.secret_key.get_secret_value(), str(session.session_id)),
        idle_timeout_minutes=settings.session_idle_minutes,
    )


@router.post("/logout")
async def logout(
    session: Authed, request: Request, response: Response, settings: SettingsDep
) -> dict[str, bool]:
    token = request.cookies.get(settings.session_cookie_name)
    async with auth_tx() as db:
        if token:
            await destroy_session(db, token)
        await audit(db, "auth.logout", session.user_id)
    clear_session_cookie(response, settings)
    return {"ok": True}
