"""Revisionslogg för säkerhetshändelser (app.audit_log).

Loggar vad som hände, aldrig innehåll: ingen e-post, inga svar, ingen fritext.
"""

import json
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from .config import get_settings
from .security.tokens import pseudonym

AuditAction = Literal[
    "auth.magic_link.requested",
    "auth.login",
    "auth.login.failed",
    "auth.logout",
    "auth.passkey.added",
    "auth.passkey.removed",
    "consent.granted",
    "consent.revoked",
    "data.exported",
    "account.deleted",
    "reminders.changed",
    "reminders.sent",
    "admin.promoted",
    "admin.stats.viewed",
]


async def audit(
    session: AsyncSession,
    action: AuditAction,
    user_id: UUID | None = None,
    meta: dict[str, Any] | None = None,
) -> None:
    key = get_settings().pseudonym_key.get_secret_value()
    # Ren SQL utan RETURNING: rollerna har bara INSERT-behörighet, inte SELECT.
    await session.execute(
        text(
            "insert into app.audit_log (action, actor, meta) values (:action, :actor, cast(:meta as jsonb))"
        ),
        {"action": action, "actor": pseudonym(key, user_id), "meta": json.dumps(meta or {})},
    )
