"""Dagboken. Allt utom tid och om oron är uppskjuten är krypterat."""

from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, HTTPException, Query, status
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import delete, select

from ..auth.deps import Authed
from ..models import JournalEntry
from .base import UserData, health_tx, local_date, today

router = APIRouter(prefix="/api/journal", tags=["journal"])

Topic = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Action = Annotated[str, StringConstraints(strip_whitespace=True, max_length=300)]
Kind = Literal["practical", "hypothetical"]


class EntryIn(BaseModel):
    intensity: int = Field(ge=0, le=10)
    topic: Topic = ""
    kind: Kind | None = None
    action: Action = ""
    postponed: bool = False


class EntryPatch(BaseModel):
    intensity: int | None = Field(default=None, ge=0, le=10)
    topic: Topic | None = None
    kind: Kind | None = None
    action: Action | None = None
    postponed: bool | None = None


class EntryOut(BaseModel):
    id: str
    created_at: datetime
    postponed: bool
    intensity: int
    topic: str
    kind: Kind | None
    action: str


class DayOut(BaseModel):
    date: date
    count: int
    mean: float | None


class SummaryOut(BaseModel):
    days: list[DayOut]
    practical: int
    hypothetical: int


def _out(u: UserData, row: JournalEntry) -> EntryOut:
    p = u.open("journal_entries", row.id, row.payload)
    return EntryOut(
        id=str(row.id),
        created_at=row.created_at,
        postponed=row.postponed,
        intensity=p["intensity"],
        topic=p["topic"],
        kind=p.get("kind"),
        action=p["action"],
    )


async def _entries(u: UserData, days: int) -> list[EntryOut]:
    since = datetime.now(UTC) - timedelta(days=days)
    rows = (
        await u.db.execute(
            select(JournalEntry)
            .where(JournalEntry.created_at >= since)
            .order_by(JournalEntry.created_at.desc())
        )
    ).scalars()
    return [_out(u, r) for r in rows]


@router.get("")
async def list_entries(session: Authed, days: Annotated[int, Query(ge=1, le=366)] = 60) -> list[EntryOut]:
    async with health_tx(session) as u:
        return await _entries(u, days)


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_entry(body: EntryIn, session: Authed) -> EntryOut:
    async with health_tx(session) as u:
        row_id = uuid4()
        payload = body.model_dump(exclude={"postponed"})
        row = JournalEntry(
            id=row_id,
            user_id=u.user_id,
            postponed=body.postponed,
            created_at=datetime.now(UTC),
            payload=u.seal("journal_entries", row_id, payload),
        )
        u.db.add(row)
        await u.db.flush()
        return _out(u, row)


async def _get(u: UserData, entry_id: UUID) -> JournalEntry:
    row = await u.db.get(JournalEntry, entry_id)  # RLS: bara egna rader syns
    if row is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Anteckningen finns inte.")
    return row


@router.patch("/{entry_id}")
async def update_entry(entry_id: UUID, body: EntryPatch, session: Authed) -> EntryOut:
    async with health_tx(session) as u:
        row = await _get(u, entry_id)
        payload = u.open("journal_entries", row.id, row.payload)
        for key in body.model_fields_set - {"postponed"}:
            value = getattr(body, key)
            if value is not None or key == "kind":
                payload[key] = value
        if body.postponed is not None:
            row.postponed = body.postponed
        row.payload = u.seal("journal_entries", row.id, payload)
        row.updated_at = datetime.now(UTC)
        await u.db.flush()
        return _out(u, row)


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_entry(entry_id: UUID, session: Authed) -> None:
    async with health_tx(session) as u:
        result = await u.db.execute(delete(JournalEntry).where(JournalEntry.id == entry_id))
        if result.rowcount == 0:  # type: ignore[attr-defined]
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Anteckningen finns inte.")


@router.get("/summary")
async def summary(session: Authed) -> SummaryOut:
    """De senaste 14 dagarna: snittet per dag och hur många som är praktisk eller hypotetisk oro."""
    async with health_tx(session) as u:
        entries = await _entries(u, 15)
    day0 = today()
    days = []
    for i in range(13, -1, -1):
        d = day0 - timedelta(days=i)
        values = [e.intensity for e in entries if local_date(e.created_at) == d]
        days.append(
            DayOut(date=d, count=len(values), mean=round(sum(values) / len(values), 1) if values else None)
        )
    recent = [e for e in entries if local_date(e.created_at) > day0 - timedelta(days=14)]
    return SummaryOut(
        days=days,
        practical=sum(e.kind == "practical" for e in recent),
        hypothetical=sum(e.kind == "hypothetical" for e in recent),
    )
