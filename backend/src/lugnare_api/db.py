"""Databasanslutningar.

Två motorer med olika roller (docs/DECISIONS.md D-018):
- auth: inloggningskoden, rollen lugnare_auth.
- app:  allt annat, rollen lugnare_app, alltid med RLS för inloggad användare.

app_tx() sätter app.user_id i transaktionen. RLS i databasen gör att en fråga
som glömmer att filtrera på användare ändå bara ser användarens egna rader.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from functools import lru_cache
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, create_async_engine

from .config import get_settings


def _async_url(url: str) -> str:
    return url.replace("postgres://", "postgresql+psycopg://", 1).replace(
        "postgresql://", "postgresql+psycopg://", 1
    )


@lru_cache
def auth_engine() -> AsyncEngine:
    return create_async_engine(_async_url(get_settings().database_url_auth), pool_pre_ping=True)


@lru_cache
def app_engine() -> AsyncEngine:
    return create_async_engine(_async_url(get_settings().database_url_app), pool_pre_ping=True)


@asynccontextmanager
async def auth_tx() -> AsyncIterator[AsyncSession]:
    async with AsyncSession(auth_engine(), expire_on_commit=False) as session, session.begin():
        yield session


@asynccontextmanager
async def app_tx(user_id: UUID) -> AsyncIterator[AsyncSession]:
    async with AsyncSession(app_engine(), expire_on_commit=False) as session, session.begin():
        await session.execute(text("select set_config('app.user_id', :uid, true)"), {"uid": str(user_id)})
        yield session


async def dispose_engines() -> None:
    for factory in (auth_engine, app_engine):
        if factory.cache_info().currsize:
            await factory().dispose()
            factory.cache_clear()
