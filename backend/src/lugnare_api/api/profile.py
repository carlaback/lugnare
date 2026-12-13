"""Profil, teman, inställningar och välkomstflödet.

Profilen är minimal: frivilligt namn, valda teman och ett frivilligt mål. Åldern frågas
inte efter. Intyget om 18 år ligger i samtycket (docs/DECISIONS.md D-026).
"""

from datetime import UTC, datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, StringConstraints, field_validator
from sqlalchemy import func, select

from .. import content
from ..auth.deps import Authed
from ..models import Assessment, UserSettings
from .base import health_tx, latest_consents, local_date, today
from .state import load_profile, save_profile

router = APIRouter(prefix="/api", tags=["profile"])

Name = Annotated[str, StringConstraints(strip_whitespace=True, max_length=40)]
Goal = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
ONE_THING_AUTO_DAYS = 7


class ProfileOut(BaseModel):
    name: str | None
    themes: list[str]
    goal: str | None
    age_18: bool
    onboarded: bool
    program_started_on: str | None


class ProfileIn(BaseModel):
    name: Name | None = None
    themes: list[str] | None = Field(default=None, min_length=1, max_length=5)
    goal: Goal | None = None

    @field_validator("themes")
    @classmethod
    def _known_themes(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        if len(set(value)) != len(value) or not set(value) <= content.themes().keys:
            raise ValueError("Okänt tema")
        return value


class SettingsOut(BaseModel):
    text_size: int
    reduced_motion: bool
    high_contrast: bool
    one_thing_mode: Literal["auto", "on", "off"]
    one_thing_active: bool
    intro_hidden: bool
    worry_time: str  # HH:MM


class SettingsIn(BaseModel):
    text_size: int | None = Field(default=None, ge=0, le=2)
    reduced_motion: bool | None = None
    high_contrast: bool | None = None
    one_thing_mode: Literal["auto", "on", "off"] | None = None
    intro_hidden: bool | None = None
    worry_time: time | None = None


@router.get("/profile")
async def get_profile(session: Authed) -> ProfileOut:
    async with health_tx(session) as u:
        profile = await load_profile(u)
        consents = await latest_consents(u.db)
    return ProfileOut(
        name=profile.name,
        themes=profile.themes,
        goal=profile.goal,
        age_18=consents.get("age_18", False),
        onboarded=profile.onboarded_at is not None,
        program_started_on=profile.start.isoformat() if profile.start else None,
    )


@router.patch("/profile")
async def update_profile(body: ProfileIn, session: Authed) -> ProfileOut:
    fields = body.model_fields_set
    async with health_tx(session) as u:
        profile = await load_profile(u)
        if "name" in fields:
            profile.name = body.name or None
        if "themes" in fields and body.themes is not None:
            profile.themes = body.themes
        if "goal" in fields:
            profile.goal = body.goal or None
        await save_profile(u, profile)
    return await get_profile(session)


@router.post("/onboarding/complete")
async def complete_onboarding(session: Authed) -> ProfileOut:
    """Avslutar välkomstflödet. Kräver valda teman och en GAD-7. Programmet startar nu."""
    async with health_tx(session) as u:
        profile = await load_profile(u)
        if not profile.themes:
            raise HTTPException(status.HTTP_409_CONFLICT, "Välj minst ett tema först.")
        has_gad7 = (
            await u.db.execute(
                select(func.count()).select_from(Assessment).where(Assessment.instrument == "gad7")
            )
        ).scalar_one()
        if not has_gad7:
            raise HTTPException(status.HTTP_409_CONFLICT, "Svara på frågorna om hur du mått först.")
        if profile.onboarded_at is None:
            now = datetime.now(UTC)
            profile.onboarded_at = now
            profile.program_started_at = now
            await save_profile(u, profile)
    return await get_profile(session)


def _one_thing_active(mode: str, start: datetime | None) -> bool:
    """Bara en sak idag: auto betyder på de första 7 dagarna (docs/DECISIONS.md D-029)."""
    if mode != "auto":
        return mode == "on"
    return start is None or today() < local_date(start) + timedelta(days=ONE_THING_AUTO_DAYS)


@router.get("/settings")
async def get_settings_(session: Authed) -> SettingsOut:
    async with health_tx(session) as u:
        row = await u.db.get(UserSettings, u.user_id) or UserSettings(
            text_size=0,
            reduced_motion=False,
            high_contrast=False,
            one_thing_mode="auto",
            intro_hidden=False,
            worry_time=time(18, 0),
        )
        profile = await load_profile(u)
    return SettingsOut(
        text_size=row.text_size,
        reduced_motion=row.reduced_motion,
        high_contrast=row.high_contrast,
        one_thing_mode=row.one_thing_mode,
        one_thing_active=_one_thing_active(row.one_thing_mode, profile.program_started_at),
        intro_hidden=row.intro_hidden,
        worry_time=row.worry_time.strftime("%H:%M"),
    )


@router.patch("/settings")
async def update_settings(body: SettingsIn, session: Authed) -> SettingsOut:
    async with health_tx(session) as u:
        row = await u.db.get(UserSettings, u.user_id)
        if row is None:
            row = UserSettings(user_id=u.user_id)
            u.db.add(row)
        for key in body.model_fields_set:
            value = getattr(body, key)
            if value is not None:
                setattr(row, key, value)
        row.updated_at = func.now()
    return await get_settings_(session)
