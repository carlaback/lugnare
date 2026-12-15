"""Mina uppgifter: export, radering och påminnelser (GDPR art. 15, 17 och 20).

- Export och radering kräver inte samtycke. Den som har återkallat samtycket ska
  fortfarande kunna ta ut och radera sin data.
- Radering förstör först användarens datanyckel (crypto-shredding) och tar sedan
  bort kontot. Alla tabeller har ON DELETE CASCADE mot auth.users (D-038).
- Påminnelser är avstängda tills användaren slår på dem, och mejlet säger aldrig
  något om hälsan (D-039).
"""

from datetime import UTC, datetime, time
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Response, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .. import content
from ..audit import audit
from ..auth.deps import Authed, SettingsDep
from ..auth.sessions import clear_session_cookie
from ..core import scoring
from ..crypto import user_keys
from ..db import app_tx, auth_tx
from ..models import (
    Assessment,
    Consent,
    Draft,
    ExerciseEntry,
    ExerciseLog,
    JournalEntry,
    LessonProgress,
    Passkey,
    Profile,
    RelapsePlan,
    Reminder,
    TaskProgress,
    User,
    UserKey,
    UserSettings,
)
from .base import UserData

router = APIRouter(prefix="/api/me", tags=["account"])

EXPORT_VERSION = 1


def _iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None


def _score(instrument: Literal["gad7", "phq9"], answers: list[int]) -> int | None:
    items = len(content.instrument(instrument).items)
    return scoring.total(answers) if len(answers) == items else None


async def collect_export(session: Authed) -> dict[str, Any]:
    """All data om användaren, dekrypterad. Bara för användaren själv."""
    async with app_tx(session.user_id) as db:
        u = UserData(db, await user_keys().cipher(db, session.user_id), session.user_id)
        user = (await db.execute(select(User.email, User.created_at))).one()  # RLS: bara egen rad
        consents = (await db.execute(select(Consent).order_by(Consent.created_at, Consent.id))).scalars()
        profile = (await db.execute(select(Profile))).scalar_one_or_none()
        settings = (await db.execute(select(UserSettings))).scalar_one_or_none()
        assessments = (await db.execute(select(Assessment).order_by(Assessment.taken_at))).scalars().all()
        journal = (await db.execute(select(JournalEntry).order_by(JournalEntry.created_at))).scalars().all()
        lessons = (await db.execute(select(LessonProgress).order_by(LessonProgress.lesson_key))).scalars()
        tasks = (await db.execute(select(TaskProgress).order_by(TaskProgress.done_at))).scalars()
        logs = (await db.execute(select(ExerciseLog).order_by(ExerciseLog.created_at))).scalars()
        entries = (await db.execute(select(ExerciseEntry).order_by(ExerciseEntry.created_at))).scalars().all()
        plan = (await db.execute(select(RelapsePlan))).scalar_one_or_none()
        drafts = (await db.execute(select(Draft).order_by(Draft.key))).scalars().all()

        profile_data = u.open("profiles", u.user_id, profile.payload) if profile and profile.payload else {}
        assessment_out = []
        for a in assessments:
            p = u.open("assessments", a.id, a.payload)
            assessment_out.append(
                {
                    "instrument": a.instrument,
                    "context": a.context,
                    "taken_at": _iso(a.taken_at),
                    "answers": p["answers"],
                    "function": p.get("function"),
                    "score": _score(a.instrument, p["answers"]),  # type: ignore[arg-type]
                }
            )
        export: dict[str, Any] = {
            "format": "lugnare-export",
            "version": EXPORT_VERSION,
            "exported_at": datetime.now(UTC).isoformat(),
            "account": {"email": user.email, "created_at": _iso(user.created_at)},
            "consents": [
                {"kind": c.kind, "action": c.action, "text_version": c.text_version, "at": _iso(c.created_at)}
                for c in consents
            ],
            "profile": {
                **profile_data,
                "onboarded_at": _iso(profile.onboarded_at) if profile else None,
                "program_started_at": _iso(profile.program_started_at) if profile else None,
            },
            "settings": (
                {
                    "text_size": settings.text_size,
                    "reduced_motion": settings.reduced_motion,
                    "high_contrast": settings.high_contrast,
                    "one_thing_mode": settings.one_thing_mode,
                    "worry_time": settings.worry_time.strftime("%H:%M"),
                    "exposure_warning_ack_at": _iso(settings.exposure_warning_ack_at),
                }
                if settings
                else None
            ),
            "assessments": assessment_out,
            "journal": [
                {
                    "created_at": _iso(j.created_at),
                    "updated_at": _iso(j.updated_at),
                    "postponed": j.postponed,
                    **u.open("journal_entries", j.id, j.payload),
                }
                for j in journal
            ],
            "lessons": [
                {"lesson": lp.lesson_key, "position": lp.position, "completed_at": _iso(lp.completed_at)}
                for lp in lessons
            ],
            "tasks": [{"task": t.task_key, "done_at": _iso(t.done_at)} for t in tasks],
            "exercise_logs": [
                {"exercise": e.exercise_key, "at": _iso(e.created_at), "duration_s": e.duration_s}
                for e in logs
            ],
            "exercise_entries": [
                {
                    "exercise": e.exercise_key,
                    "created_at": _iso(e.created_at),
                    "updated_at": _iso(e.updated_at),
                    "data": u.open("exercise_entries", e.id, e.payload),
                }
                for e in entries
            ],
            "relapse_plan": (
                {**u.open("relapse_plans", u.user_id, plan.payload), "updated_at": _iso(plan.updated_at)}
                if plan
                else None
            ),
            "drafts": [
                {"key": d.key, "updated_at": _iso(d.updated_at), "data": u.open("drafts", d.key, d.payload)}
                for d in drafts
            ],
        }
        await audit(db, "data.exported", session.user_id)

    async with auth_tx() as adb:
        passkeys = (
            await adb.execute(
                select(Passkey).where(Passkey.user_id == session.user_id).order_by(Passkey.created_at)
            )
        ).scalars()
        reminder = await adb.get(Reminder, session.user_id)
        last_login = (
            await adb.execute(select(User.last_login_at).where(User.id == session.user_id))
        ).scalar()
    export["account"]["last_login_at"] = _iso(last_login)
    export["passkeys"] = [
        {"name": p.name, "created_at": _iso(p.created_at), "last_used_at": _iso(p.last_used_at)}
        for p in passkeys
    ]
    export["reminders"] = (
        {"enabled": reminder.enabled, "send_time": reminder.send_time.strftime("%H:%M")} if reminder else None
    )
    return export


@router.get("/export")
async def export_data(session: Authed, response: Response) -> dict[str, Any]:
    data = await collect_export(session)
    day = data["exported_at"][:10]
    response.headers["Content-Disposition"] = f'attachment; filename="lugnare-{day}.json"'
    return data


class DeleteIn(BaseModel):
    confirm: Literal[True]


async def delete_account(user_id: UUID) -> None:
    # 1. Crypto-shredding: utan datanyckeln går inget krypterat fält att läsa, inte heller
    #    i en säkerhetskopia, så snart den har roterats bort (D-038).
    async with app_tx(user_id) as db:
        await db.execute(delete(UserKey))  # RLS: bara egen nyckel
    user_keys().forget(user_id)
    # 2. Kontot och, via ON DELETE CASCADE, alla rader i auth och app.
    async with auth_tx() as db:
        await audit(db, "account.deleted", user_id)
        await db.execute(delete(User).where(User.id == user_id))


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(body: DeleteIn, session: Authed, settings: SettingsDep, response: Response) -> None:
    await delete_account(session.user_id)
    clear_session_cookie(response, settings)


class RemindersIO(BaseModel):
    enabled: bool
    send_time: time


@router.get("/reminders")
async def get_reminders(session: Authed) -> RemindersIO:
    async with auth_tx() as db:
        row = await db.get(Reminder, session.user_id)
    return (
        RemindersIO(enabled=row.enabled, send_time=row.send_time)
        if row
        else RemindersIO(enabled=False, send_time=time(9, 0))
    )


@router.put("/reminders")
async def put_reminders(body: RemindersIO, session: Authed) -> RemindersIO:
    send_time = body.send_time.replace(second=0, microsecond=0, tzinfo=None)
    async with auth_tx() as db:
        stmt = insert(Reminder).values(user_id=session.user_id, enabled=body.enabled, send_time=send_time)
        await db.execute(
            stmt.on_conflict_do_update(
                index_elements=[Reminder.user_id],
                set_={"enabled": body.enabled, "send_time": send_time, "updated_at": datetime.now(UTC)},
            )
        )
        await audit(db, "reminders.changed", session.user_id, {"enabled": body.enabled})
    return RemindersIO(enabled=body.enabled, send_time=send_time)
