"""Din plan framåt (återfallsplanen). Allt innehåll är krypterat.

Planen går att skriva när som helst, men programmet föreslår den i vecka 4.
"""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, StringConstraints
from sqlalchemy.dialects.postgresql import insert

from ..auth.deps import Authed
from ..models import RelapsePlan
from .base import health_tx

router = APIRouter(prefix="/api/plan", tags=["plan"])

Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]


class PlanBody(BaseModel):
    signs: Text = ""  # tidiga tecken på att oron tar mer plats
    tools: Text = ""  # verktyg som hjälpte mest
    actions: Text = ""  # vad jag gör när tecknen kommer


class PlanOut(PlanBody):
    updated_at: datetime | None = None


@router.get("")
async def get_plan(session: Authed) -> PlanOut:
    async with health_tx(session) as u:
        row = await u.db.get(RelapsePlan, u.user_id)
        if row is None:
            return PlanOut()
        return PlanOut(**u.open("relapse_plans", u.user_id, row.payload), updated_at=row.updated_at)


@router.put("")
async def save_plan(body: PlanBody, session: Authed) -> PlanOut:
    now = datetime.now(UTC)
    async with health_tx(session) as u:
        payload = u.seal("relapse_plans", u.user_id, body.model_dump())
        stmt = insert(RelapsePlan).values(user_id=u.user_id, payload=payload, updated_at=now)
        await u.db.execute(
            stmt.on_conflict_do_update(
                index_elements=["user_id"], set_={"payload": stmt.excluded.payload, "updated_at": now}
            )
        )
    return PlanOut(**body.model_dump(), updated_at=now)
