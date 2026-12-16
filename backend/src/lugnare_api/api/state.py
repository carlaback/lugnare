"""Läser och skriver användarens data, med kryptering, och räknar fram programmets läge."""

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any, Literal
from uuid import UUID

from sqlalchemy import func, select

from .. import content
from ..core.program import WeekLessons, current_week, unlock_date, week_done, week_open
from ..models import Assessment, ExerciseLog, JournalEntry, LessonProgress, Profile, RelapsePlan, TaskProgress
from ..safety import AssessmentPoint, SafetyContext
from .base import UserData, local_date, today

# --- Profil ---------------------------------------------------------------------------


@dataclass
class ProfileData:
    name: str | None = None
    themes: list[str] = field(default_factory=list)
    goal: str | None = None
    onboarded_at: datetime | None = None
    program_started_at: datetime | None = None

    @property
    def start(self) -> date | None:
        return local_date(self.program_started_at) if self.program_started_at else None


async def load_profile(u: UserData) -> ProfileData:
    row = await u.db.get(Profile, u.user_id)
    if row is None:
        return ProfileData()
    payload: dict[str, Any] = u.open("profiles", u.user_id, row.payload) if row.payload else {}
    return ProfileData(
        name=payload.get("name"),
        themes=payload.get("themes", []),
        goal=payload.get("goal"),
        onboarded_at=row.onboarded_at,
        program_started_at=row.program_started_at,
    )


async def save_profile(u: UserData, profile: ProfileData) -> None:
    payload = u.seal(
        "profiles", u.user_id, {"name": profile.name, "themes": profile.themes, "goal": profile.goal}
    )
    row = await u.db.get(Profile, u.user_id)
    if row is None:
        row = Profile(user_id=u.user_id)
        u.db.add(row)
    row.payload = payload
    row.onboarded_at = profile.onboarded_at
    row.program_started_at = profile.program_started_at
    row.updated_at = func.now()


# --- Skattningar ----------------------------------------------------------------------


@dataclass(frozen=True)
class AssessmentData:
    id: UUID
    instrument: Literal["gad7", "phq9"]
    context: str
    taken_at: datetime
    answers: list[int]
    function: int | None

    @property
    def total(self) -> int:
        return sum(self.answers)

    @property
    def taken_on(self) -> date:
        return local_date(self.taken_at)


async def load_assessments(u: UserData) -> list[AssessmentData]:
    rows = (await u.db.execute(select(Assessment).order_by(Assessment.taken_at, Assessment.id))).scalars()
    out = []
    for row in rows:
        payload = u.open("assessments", row.id, row.payload)
        out.append(
            AssessmentData(
                id=row.id,
                instrument=row.instrument,  # type: ignore[arg-type]
                context=row.context,
                taken_at=row.taken_at,
                answers=payload["answers"],
                function=payload.get("function"),
            )
        )
    return out


def safety_context(assessments: list[AssessmentData]) -> SafetyContext:
    gad7 = [
        AssessmentPoint(a.taken_on, a.total, function=a.function)
        for a in assessments
        if a.instrument == "gad7"
    ]
    phq9 = [
        AssessmentPoint(a.taken_on, a.total, item9=a.answers[8])
        for a in assessments
        if a.instrument == "phq9"
    ]
    return SafetyContext(gad7=gad7, phq9=phq9)


# --- Dagbok ---------------------------------------------------------------------------


async def logged_on(u: UserData, day: date) -> bool:
    rows = (
        await u.db.execute(select(JournalEntry.created_at).order_by(JournalEntry.created_at.desc()).limit(50))
    ).all()
    return any(local_date(created) == day for (created,) in rows)


# --- Programmet -----------------------------------------------------------------------


@dataclass(frozen=True)
class PlanItemView:
    key: str
    kind: Literal["lesson", "task"]
    type: str  # read, practice, log, measure, write
    title: str
    link: str
    done: bool
    minutes: int | None = None


@dataclass(frozen=True)
class WeekView:
    n: int
    title: str
    goal: str
    open: bool
    done: bool
    unlock_on: date
    items: list[PlanItemView]


@dataclass(frozen=True)
class ProgramView:
    key: str
    title: str
    week: int
    weeks: list[WeekView]

    @property
    def current(self) -> WeekView:
        return self.weeks[self.week - 1]


def program_key(themes: list[str]) -> str | None:
    """Programmet för det första valda temat som har ett. I v1 finns bara worry (D-025)."""
    by_key = {t.key: t for t in content.themes().themes}
    for key in themes:
        theme = by_key.get(key)
        if theme and theme.program:
            return theme.program
    return None


async def lesson_progress(u: UserData) -> dict[str, LessonProgress]:
    rows = (await u.db.execute(select(LessonProgress))).scalars()
    return {r.lesson_key: r for r in rows}


async def exercise_done_on(u: UserData, key: str, day: date) -> bool:
    rows = (
        await u.db.execute(
            select(ExerciseLog.created_at)
            .where(ExerciseLog.exercise_key == key)
            .order_by(ExerciseLog.created_at.desc())
            .limit(20)
        )
    ).all()
    return any(local_date(created) == day for (created,) in rows)


async def has_plan(u: UserData) -> bool:
    return await u.db.get(RelapsePlan, u.user_id) is not None


async def done_tasks(u: UserData) -> set[str]:
    return set((await u.db.execute(select(TaskProgress.task_key))).scalars())


def build_program(
    profile: ProfileData,
    read: set[str],
    tasks_done: set[str],
    gad7_dates: list[date],
    day: date | None = None,
    has_plan: bool = False,
) -> ProgramView | None:
    key = program_key(profile.themes)
    start = profile.start
    if key is None or start is None:
        return None
    day = day or today()
    prog = content.program(key)
    weeks = [WeekLessons(w.n, [k for k in w.lessons if content.lesson(k)]) for w in prog.weeks]
    cur = current_week(weeks, start, day, read)

    views = []
    for w, wl in zip(prog.weeks, weeks, strict=True):
        begin, end = unlock_date(start, w.n), unlock_date(start, w.n) + timedelta(days=7)
        items = []
        for k in wl.lessons:
            lesson = content.lesson(k)
            assert lesson is not None  # noqa: S101 - filtrerat ovan
            items.append(
                PlanItemView(
                    k, "lesson", "read", lesson.title, f"/lektion/{k}", k in read, minutes=lesson.minutes
                )
            )
        for t in w.tasks:
            auto_done = (t.auto == "gad7" and any(begin <= d < end for d in gad7_dates)) or (
                t.auto == "plan" and has_plan
            )
            items.append(
                PlanItemView(t.key, "task", t.type, t.title, t.link, auto_done or t.key in tasks_done)
            )
        views.append(
            WeekView(
                n=w.n,
                title=w.title,
                goal=w.goal,
                open=week_open(weeks, w.n, start, day, read),
                done=bool(wl.lessons) and week_done(wl, read),
                unlock_on=begin,
                items=items,
            )
        )
    return ProgramView(key=key, title=prog.title, week=cur, weeks=views)
