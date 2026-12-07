"""Gemensamt för hälsofunktionernas API."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import date, datetime
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.sessions import CurrentSession
from ..config import get_settings
from ..crypto import FieldCipher, aad_for, decrypt_json, encrypt_json, user_keys
from ..db import app_tx
from ..models import Consent


async def latest_consents(db: AsyncSession) -> dict[str, bool]:
    rows = (
        await db.execute(
            select(Consent.kind, Consent.action)
            .ext(distinct_on(Consent.kind))
            .order_by(Consent.kind, Consent.created_at.desc(), Consent.id.desc())
        )
    ).all()
    return {kind: action == "granted" for kind, action in rows}


@dataclass
class UserData:
    db: AsyncSession
    cipher: FieldCipher
    user_id: UUID

    def seal(self, table: str, row_id: object, value: Any) -> bytes:
        return encrypt_json(self.cipher, value, aad_for(table, self.user_id, row_id))

    def open(self, table: str, row_id: object, blob: bytes) -> Any:
        return decrypt_json(self.cipher, blob, aad_for(table, self.user_id, row_id))


@asynccontextmanager
async def health_tx(session: CurrentSession) -> AsyncIterator[UserData]:
    async with app_tx(session.user_id) as db:
        consents = await latest_consents(db)
        if not (consents.get("age_18") and consents.get("health_data_art9")):
            raise HTTPException(
                status.HTTP_403_FORBIDDEN, "Samtycke till behandling av hälsouppgifter saknas."
            )
        cipher = await user_keys().cipher(db, session.user_id)
        yield UserData(db, cipher, session.user_id)


def tz() -> ZoneInfo:
    return ZoneInfo(get_settings().timezone)


def today() -> date:
    return datetime.now(tz()).date()


def local_date(moment: datetime) -> date:
    return moment.astimezone(tz()).date()
