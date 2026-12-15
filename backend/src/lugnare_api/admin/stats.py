"""Aggregerad statistik över användningen. Bara antal, aldrig enskilda användare.

Grupper med färre än K_MIN användare eller händelser visas som null, så att ingen
enskild person går att peka ut i en liten grupp.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

K_MIN = 5


def suppress(n: int) -> int | None:
    return n if n == 0 or n >= K_MIN else None


async def _count(db: AsyncSession, sql: str, **params: Any) -> int | None:
    return suppress(int((await db.execute(text(sql), params)).scalar_one()))


async def _grouped(db: AsyncSession, sql: str, **params: Any) -> dict[str, int | None]:
    rows = (await db.execute(text(sql), params)).all()
    return {str(key): suppress(int(n)) for key, n in rows}


async def usage_stats(db: AsyncSession) -> dict[str, Any]:
    now = datetime.now(UTC)
    d7, d30 = now - timedelta(days=7), now - timedelta(days=30)
    return {
        "generated_at": now.isoformat(),
        "k_min": K_MIN,
        "users": {
            "total": await _count(db, "select count(*) from auth.users where role = 'user'"),
            "new_30d": await _count(
                db, "select count(*) from auth.users where role = 'user' and created_at >= :d", d=d30
            ),
            "active_7d": await _count(
                db, "select count(*) from auth.users where role = 'user' and last_login_at >= :d", d=d7
            ),
            "consented": await _count(
                db,
                """
                select count(*) from (
                  select distinct on (user_id) action from app.consents
                  where kind = 'health_data_art9'
                  order by user_id, created_at desc, id desc
                ) latest where action = 'granted'
                """,
            ),
            "onboarded": await _count(db, "select count(*) from app.profiles where onboarded_at is not null"),
            "program_started": await _count(
                db, "select count(*) from app.profiles where program_started_at is not null"
            ),
            "reminders_on": await _count(db, "select count(*) from auth.reminders where enabled"),
        },
        "assessments_30d": await _grouped(
            db,
            """
            select instrument || ':' || context, count(*) from app.assessments
            where taken_at >= :d group by 1 order by 1
            """,
            d=d30,
        ),
        "journal_users_7d": await _count(
            db, "select count(distinct user_id) from app.journal_entries where created_at >= :d", d=d7
        ),
        "lessons_completed": await _grouped(
            db,
            """
            select lesson_key, count(*) from app.lesson_progress
            where completed_at is not null group by 1 order by 1
            """,
        ),
        "tasks_done": await _grouped(
            db, "select task_key, count(*) from app.task_progress group by 1 order by 1"
        ),
        "exercises_30d": await _grouped(
            db,
            """
            select exercise_key, count(*) from (
              select exercise_key from app.exercise_logs where created_at >= :d
              union all
              select exercise_key from app.exercise_entries where created_at >= :d
            ) used group by 1 order by 1
            """,
            d=d30,
        ),
    }
