"""Åldersintyg och samtycke till behandling av hälsouppgifter (GDPR art. 9.2 a).

- Samtycket är separat från användarvillkoren och lämnas med en aktiv handling.
- Varje lämnat och återkallat samtycke sparas som en ny rad med textversion och
  tidpunkt (append-only), så att det går att visa vad användaren godkände och när.
- Ett återkallat samtycke stänger appens hälsofunktioner tills användaren samtycker
  igen eller raderar kontot.
"""

import json
from functools import lru_cache
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import distinct_on

from ..audit import audit
from ..auth.deps import Authed
from ..config import get_settings
from ..db import app_tx, auth_tx
from ..models import Consent, Reminder, User

router = APIRouter(prefix="/api", tags=["consent"])

Kind = Literal["age_18", "health_data_art9"]


@lru_cache
def consent_text() -> dict[str, Any]:
    path = get_settings().content_dir / "legal" / "samtycke.sv.json"
    data: dict[str, Any] = json.loads(path.read_text(encoding="utf-8"))
    return data


class ConsentStatus(BaseModel):
    age_18: bool
    health_data_art9: bool


class MeOut(BaseModel):
    id: str
    email: str
    consent: ConsentStatus
    needs_consent: bool
    consent_text_version: str


class ConsentIn(BaseModel):
    age_confirmed: Literal[True]
    health_data_consent: Literal[True]
    text_version: str


class RevokeIn(BaseModel):
    kind: Literal["health_data_art9"]


@router.get("/consent/text")
async def get_consent_text() -> dict[str, Any]:
    return consent_text()


@router.get("/me")
async def me(session: Authed) -> MeOut:
    async with app_tx(session.user_id) as db:
        email = (await db.execute(select(User.email))).scalar_one()  # RLS: bara egen rad
        rows = (
            await db.execute(
                select(Consent.kind, Consent.action)
                .ext(distinct_on(Consent.kind))
                .order_by(Consent.kind, Consent.created_at.desc(), Consent.id.desc())
            )
        ).all()
    latest = {kind: action == "granted" for kind, action in rows}
    status_ = ConsentStatus(
        age_18=latest.get("age_18", False), health_data_art9=latest.get("health_data_art9", False)
    )
    return MeOut(
        id=str(session.user_id),
        email=email,
        consent=status_,
        needs_consent=not (status_.age_18 and status_.health_data_art9),
        consent_text_version=consent_text()["version"],
    )


@router.post("/consent", status_code=status.HTTP_201_CREATED)
async def give_consent(body: ConsentIn, session: Authed) -> dict[str, bool]:
    version = consent_text()["version"]
    if body.text_version != version:
        raise HTTPException(status.HTTP_409_CONFLICT, "Texten har ändrats. Läs igenom den igen.")
    async with app_tx(session.user_id) as db:
        for kind in ("age_18", "health_data_art9"):
            db.add(Consent(user_id=session.user_id, kind=kind, action="granted", text_version=version))
        await audit(db, "consent.granted", session.user_id, {"version": version})
    return {"ok": True}


@router.post("/consent/revoke")
async def revoke_consent(body: RevokeIn, session: Authed) -> dict[str, bool]:
    version = consent_text()["version"]
    async with app_tx(session.user_id) as db:
        db.add(Consent(user_id=session.user_id, kind=body.kind, action="revoked", text_version=version))
        await audit(db, "consent.revoked", session.user_id, {"kind": body.kind})
    # Den som har återkallat samtycket ska inte få mejl om att använda appen.
    async with auth_tx() as adb:
        await adb.execute(update(Reminder).where(Reminder.user_id == session.user_id).values(enabled=False))
    return {"ok": True}
