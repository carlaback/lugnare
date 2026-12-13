"""Övningarnas sparade poster: problemlösning, osäkerhetsexperiment och skriven oroexponering.

- Allt innehåll är krypterat. Klartext finns bara för vilken övning och när.
- Skriven oroexponering är spärrad av säkerhetsregel SR-005: användaren måste ha
  bekräftat varningen och gjort en GAD-7 de senaste 7 dagarna. Spärren gäller på
  servern, inte bara i frontend.
"""

from datetime import UTC, datetime
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field, StringConstraints, ValidationError
from sqlalchemy import delete, func, select

from ..auth.deps import Authed
from ..models import ExerciseEntry, UserSettings
from ..safety import SR005_ID, ExposureCheck, exposure_check
from .base import UserData, health_tx, today
from .state import load_assessments, safety_context

router = APIRouter(prefix="/api/exercises", tags=["exercises"])

Key = Literal["problem", "osakerhet", "exponering"]
Short = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Long = Annotated[str, StringConstraints(strip_whitespace=True, max_length=4000)]


class Problem(BaseModel):
    problem: Short = ""
    goal: Short = ""
    solutions: Long = ""
    chosen: Short = ""
    first_step: Short = ""


class Uncertainty(BaseModel):
    situation: Short
    dropped: Short = ""  # säkerhetsbeteendet som släpps
    prediction: Short = ""
    confidence: int = Field(ge=0, le=100)
    outcome: Short | None = None  # fylls i efteråt


class Exposure(BaseModel):
    scenario: Long
    before: int = Field(ge=0, le=10)
    after: int | None = Field(default=None, ge=0, le=10)
    minutes: int | None = Field(default=None, ge=0, le=180)


SCHEMAS: dict[str, type[BaseModel]] = {"problem": Problem, "osakerhet": Uncertainty, "exponering": Exposure}


class EntryOut(BaseModel):
    id: str
    created_at: datetime
    updated_at: datetime
    data: dict[str, Any]


class CheckOut(BaseModel):
    rule_id: str
    allowed: bool
    needs_warning_ack: bool
    needs_recent_gad7: bool


def _validate(key: str, data: dict[str, Any]) -> dict[str, Any]:
    try:
        return SCHEMAS[key].model_validate(data).model_dump()
    except ValidationError as exc:
        fields = [".".join(str(p) for p in e["loc"]) for e in exc.errors()]
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, {"fields": fields}) from exc


def _out(u: UserData, row: ExerciseEntry) -> EntryOut:
    return EntryOut(
        id=str(row.id),
        created_at=row.created_at,
        updated_at=row.updated_at,
        data=u.open("exercise_entries", row.id, row.payload),
    )


async def _exposure(u: UserData) -> ExposureCheck:
    settings = await u.db.get(UserSettings, u.user_id)
    acknowledged = bool(settings and settings.exposure_warning_ack_at)
    return exposure_check(safety_context(await load_assessments(u)), today(), acknowledged)


@router.get("/exponering/check")
async def check_exposure(session: Authed) -> CheckOut:
    async with health_tx(session) as u:
        c = await _exposure(u)
    return CheckOut(rule_id=SR005_ID, **vars(c))


@router.post("/exponering/ack")
async def acknowledge_warning(session: Authed) -> CheckOut:
    async with health_tx(session) as u:
        row = await u.db.get(UserSettings, u.user_id)
        if row is None:
            row = UserSettings(user_id=u.user_id)
            u.db.add(row)
        row.exposure_warning_ack_at = datetime.now(UTC)
        await u.db.flush()
        c = await _exposure(u)
    return CheckOut(rule_id=SR005_ID, **vars(c))


@router.get("/{key}/entries")
async def list_entries(key: Key, session: Authed) -> list[EntryOut]:
    async with health_tx(session) as u:
        rows = (
            await u.db.execute(
                select(ExerciseEntry)
                .where(ExerciseEntry.exercise_key == key)
                .order_by(ExerciseEntry.created_at.desc())
                .limit(100)
            )
        ).scalars()
        return [_out(u, r) for r in rows]


@router.post("/{key}/entries", status_code=status.HTTP_201_CREATED)
async def create_entry(key: Key, body: dict[str, Any], session: Authed) -> EntryOut:
    data = _validate(key, body)
    async with health_tx(session) as u:
        if key == "exponering" and not (await _exposure(u)).allowed:
            raise HTTPException(status.HTTP_409_CONFLICT, "Läs varningen och gör veckans mätning först.")
        row_id = uuid4()
        now = datetime.now(UTC)
        row = ExerciseEntry(
            id=row_id,
            user_id=u.user_id,
            exercise_key=key,
            created_at=now,
            updated_at=now,
            payload=u.seal("exercise_entries", row_id, data),
        )
        u.db.add(row)
        await u.db.flush()
        return _out(u, row)


async def _get(u: UserData, key: str, entry_id: UUID) -> ExerciseEntry:
    row = await u.db.get(ExerciseEntry, entry_id)  # RLS: bara egna rader syns
    if row is None or row.exercise_key != key:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Posten finns inte.")
    return row


@router.patch("/{key}/entries/{entry_id}")
async def update_entry(key: Key, entry_id: UUID, body: dict[str, Any], session: Authed) -> EntryOut:
    async with health_tx(session) as u:
        row = await _get(u, key, entry_id)
        data = _validate(key, {**u.open("exercise_entries", row.id, row.payload), **body})
        row.payload = u.seal("exercise_entries", row.id, data)
        row.updated_at = func.now()
        await u.db.flush()
        await u.db.refresh(row)
        return _out(u, row)


@router.delete("/{key}/entries/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_entry(key: Key, entry_id: UUID, session: Authed) -> None:
    async with health_tx(session) as u:
        await _get(u, key, entry_id)
        await u.db.execute(delete(ExerciseEntry).where(ExerciseEntry.id == entry_id))
