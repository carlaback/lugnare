"""Admin-API. Kräver rollen admin och en session som loggades in med passkey."""

import json
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, status

from ..audit import audit
from ..auth.deps import Authed
from ..auth.sessions import CurrentSession
from ..config import get_settings
from ..db import auth_tx, readonly_tx
from .stats import usage_stats

router = APIRouter(prefix="/api/admin", tags=["admin"])


async def admin_session(session: Authed) -> CurrentSession:
    if session.role != "admin":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Saknar behörighet.")
    if session.auth_method != "passkey":
        # Andra faktorn: en magisk länk räcker inte för admin.
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Logga in med passkey för att använda admin.")
    return session


Admin = Annotated[CurrentSession, Depends(admin_session)]


@router.get("/stats")
async def stats(session: Admin) -> dict[str, Any]:
    async with readonly_tx() as db:
        data = await usage_stats(db)
    async with auth_tx() as adb:
        await audit(adb, "admin.stats.viewed", session.user_id)
    return data


@router.get("/content")
async def content_versions(session: Admin) -> list[dict[str, Any]]:
    """Versioner och granskningsstatus för innehållsfilerna. Innehållet ändras via
    pull request i repot, inte här (D-040)."""
    root = get_settings().content_dir
    out: list[dict[str, Any]] = []
    for path in sorted(root.rglob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        status_ = data.get("status")
        out.append(
            {
                "file": str(path.relative_to(root)),
                "version": data.get("version"),
                "status": status_,
                "reviewed_by": data.get("reviewedBy"),
                "reviewed_at": data.get("reviewedAt"),
                "warning": (
                    "Ska verifieras mot den validerade svenska versionen innan lansering."
                    if status_ == "NEEDS_VALIDATION"
                    else None
                ),
            }
        )
    return out
