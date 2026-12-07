"""Sessioner på servern.

- Token: 256 bitar slump i en HttpOnly-kaka. Bara en hash lagras i databasen.
- Inaktivitet: sessionen slutar gälla efter session_idle_minutes utan anrop.
- Absolut maxlängd: session_absolute_hours från inloggning, oavsett aktivitet.
- Ny session vid varje inloggning. En eventuell gammal session raderas (rotation).
- Utloggning raderar sessionen i databasen, inte bara kakan.
"""

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import Response
from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import Settings
from ..models import Session, User
from ..security.tokens import hash_token, new_token

AuthMethod = Literal["magic_link", "passkey"]
TOUCH_INTERVAL = timedelta(seconds=60)


@dataclass(frozen=True)
class CurrentSession:
    session_id: UUID
    user_id: UUID
    email: str
    role: str
    auth_method: str


async def create_session(
    db: AsyncSession, settings: Settings, user_id: UUID, method: AuthMethod, old_token: str | None
) -> str:
    if old_token:
        await db.execute(delete(Session).where(Session.token_hash == hash_token(old_token)))
    token = new_token()
    now = datetime.now(UTC)
    db.add(
        Session(
            token_hash=hash_token(token),
            user_id=user_id,
            auth_method=method,
            created_at=now,
            last_seen_at=now,
            expires_at=now + timedelta(hours=settings.session_absolute_hours),
        )
    )
    await db.execute(update(User).where(User.id == user_id).values(last_login_at=now))
    return token


async def load_session(db: AsyncSession, settings: Settings, token: str) -> CurrentSession | None:
    now = datetime.now(UTC)
    idle_limit = now - timedelta(minutes=settings.session_idle_minutes)
    row = (
        await db.execute(
            select(Session, User)
            .join(User, User.id == Session.user_id)
            .where(Session.token_hash == hash_token(token))
        )
    ).first()
    if row is None:
        return None
    session, user = row
    if session.expires_at <= now or session.last_seen_at <= idle_limit:
        await db.execute(delete(Session).where(Session.id == session.id))
        return None
    if now - session.last_seen_at >= TOUCH_INTERVAL:
        await db.execute(update(Session).where(Session.id == session.id).values(last_seen_at=now))
    return CurrentSession(session.id, user.id, user.email, user.role, session.auth_method)


async def destroy_session(db: AsyncSession, token: str) -> None:
    await db.execute(delete(Session).where(Session.token_hash == hash_token(token)))


def set_session_cookie(response: Response, settings: Settings, token: str) -> None:
    response.set_cookie(
        settings.session_cookie_name,
        token,
        max_age=settings.session_absolute_hours * 3600,
        httponly=True,
        secure=settings.is_https,
        samesite="lax",
        path="/",
    )


def clear_session_cookie(response: Response, settings: Settings) -> None:
    response.delete_cookie(
        settings.session_cookie_name, path="/", secure=settings.is_https, httponly=True, samesite="lax"
    )
