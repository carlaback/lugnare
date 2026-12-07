"""Utkast: påbörjade formulär sparas krypterade på servern (docs/DECISIONS.md D-030).

Ett utkast raderas när formuläret skickas. Nyckeln är ett kort namn som "gad7" eller
"journal-new", aldrig användardata.
"""

import json
from typing import Annotated, Any

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel
from sqlalchemy import delete, func
from sqlalchemy.dialects.postgresql import insert

from ..auth.deps import Authed
from ..models import Draft
from .base import health_tx

router = APIRouter(prefix="/api/drafts", tags=["drafts"])

Key = Annotated[str, Path(pattern=r"^[a-z0-9_.-]{1,64}$")]
MAX_BYTES = 8000


class DraftBody(BaseModel):
    data: dict[str, Any]


class DraftOut(BaseModel):
    data: dict[str, Any] | None


@router.get("/{key}")
async def get_draft(key: Key, session: Authed) -> DraftOut:
    """Inget utkast är ett vanligt svar, inte ett fel: {"data": null}."""
    async with health_tx(session) as u:
        row = await u.db.get(Draft, (u.user_id, key))
        return DraftOut(data=u.open("drafts", key, row.payload) if row else None)


@router.put("/{key}", status_code=status.HTTP_204_NO_CONTENT)
async def put_draft(key: Key, body: DraftBody, session: Authed) -> None:
    if len(json.dumps(body.data)) > MAX_BYTES:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Utkastet är för stort.")
    async with health_tx(session) as u:
        stmt = insert(Draft).values(user_id=u.user_id, key=key, payload=u.seal("drafts", key, body.data))
        await u.db.execute(
            stmt.on_conflict_do_update(
                index_elements=["user_id", "key"],
                set_={"payload": stmt.excluded.payload, "updated_at": func.now()},
            )
        )


@router.delete("/{key}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_draft(key: Key, session: Authed) -> None:
    async with health_tx(session) as u:
        await u.db.execute(delete(Draft).where(Draft.key == key))
