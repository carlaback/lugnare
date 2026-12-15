"""Programmet: veckor, lektioner med läsposition och veckans uppgifter."""

from datetime import UTC, date, datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Path, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, func
from sqlalchemy.dialects.postgresql import insert

from .. import content
from ..auth.deps import Authed
from ..models import ExerciseLog, LessonProgress, TaskProgress
from .base import UserData, health_tx
from .state import (
    ProgramView,
    build_program,
    done_tasks,
    has_plan,
    lesson_progress,
    load_assessments,
    load_profile,
)

router = APIRouter(prefix="/api", tags=["program"])

Key = Annotated[str, Path(pattern=r"^[a-z0-9-]{1,64}$")]


class ItemOut(BaseModel):
    key: str
    kind: str
    type: str
    title: str
    link: str
    done: bool
    minutes: int | None


class WeekOut(BaseModel):
    n: int
    title: str
    goal: str
    open: bool
    done: bool
    unlock_on: date
    items: list[ItemOut]


class ProgramOut(BaseModel):
    has_program: bool
    key: str | None = None
    title: str | None = None
    week: int | None = None
    weeks: list[WeekOut] = []


class ProgressOut(BaseModel):
    position: int
    completed: bool


class ProgressIn(BaseModel):
    position: int = Field(ge=0, le=100)
    completed: bool = False


class TaskIn(BaseModel):
    done: bool


class ExerciseLogIn(BaseModel):
    duration_s: int = Field(ge=0, le=86400)


async def load_program(u: UserData) -> ProgramView | None:
    profile = await load_profile(u)
    progress = await lesson_progress(u)
    read = {k for k, p in progress.items() if p.completed_at}
    gad_dates = [a.taken_on for a in await load_assessments(u) if a.instrument == "gad7"]
    return build_program(profile, read, await done_tasks(u), gad_dates, has_plan=await has_plan(u))


def program_out(view: ProgramView | None) -> ProgramOut:
    if view is None:
        return ProgramOut(has_program=False)
    return ProgramOut(
        has_program=True,
        key=view.key,
        title=view.title,
        week=view.week,
        weeks=[
            WeekOut(
                n=w.n,
                title=w.title,
                goal=w.goal,
                open=w.open,
                done=w.done,
                unlock_on=w.unlock_on,
                items=[ItemOut(**vars(i)) for i in w.items],
            )
            for w in view.weeks
        ],
    )


@router.get("/program")
async def get_program(session: Authed) -> ProgramOut:
    async with health_tx(session) as u:
        return program_out(await load_program(u))


async def _open_lesson(u: UserData, key: str) -> content.Lesson:
    lesson = content.lesson(key)
    view = await load_program(u)
    week = next((w for w in view.weeks if any(i.key == key for i in w.items)), None) if view else None
    if lesson is None or week is None or not week.open:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Lektionen är inte öppen.")
    return lesson


@router.get("/lessons/{key}/progress")
async def get_progress(key: Key, session: Authed) -> ProgressOut:
    async with health_tx(session) as u:
        await _open_lesson(u, key)
        row = await u.db.get(LessonProgress, (u.user_id, key))
    return ProgressOut(position=row.position if row else 0, completed=bool(row and row.completed_at))


@router.put("/lessons/{key}/progress")
async def save_progress(key: Key, body: ProgressIn, session: Authed) -> ProgressOut:
    async with health_tx(session) as u:
        lesson = await _open_lesson(u, key)
        position = min(body.position, len(lesson.cards))
        stmt = insert(LessonProgress).values(
            user_id=u.user_id,
            lesson_key=key,
            position=position,
            content_version=lesson.version,
            completed_at=datetime.now(UTC) if body.completed else None,
        )
        # En läst lektion förblir läst, även om användaren läser den igen.
        await u.db.execute(
            stmt.on_conflict_do_update(
                index_elements=["user_id", "lesson_key"],
                set_={
                    "position": stmt.excluded.position,
                    "content_version": stmt.excluded.content_version,
                    "completed_at": func.coalesce(LessonProgress.completed_at, stmt.excluded.completed_at),
                    "updated_at": func.now(),
                },
            )
        )
        row = await u.db.get(LessonProgress, (u.user_id, key), populate_existing=True)
    assert row is not None  # noqa: S101
    return ProgressOut(position=row.position, completed=row.completed_at is not None)


@router.put("/tasks/{key}")
async def set_task(key: Key, body: TaskIn, session: Authed) -> ProgramOut:
    async with health_tx(session) as u:
        view = await load_program(u)
        known = view and any(i.key == key and i.kind == "task" for w in view.weeks if w.open for i in w.items)
        if not known:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Uppgiften finns inte.")
        if body.done:
            await u.db.execute(
                insert(TaskProgress).values(user_id=u.user_id, task_key=key).on_conflict_do_nothing()
            )
        else:
            await u.db.execute(delete(TaskProgress).where(TaskProgress.task_key == key))
        return program_out(await load_program(u))


@router.post("/exercises/{key}/log", status_code=status.HTTP_201_CREATED)
async def log_exercise(key: Key, body: ExerciseLogIn, session: Authed) -> dict[str, bool]:
    async with health_tx(session) as u:
        u.db.add(ExerciseLog(user_id=u.user_id, exercise_key=key, duration_s=body.duration_s))
    return {"ok": True}
