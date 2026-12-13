"""Hem: hälsning, ditt nästa steg, veckans plan, senaste mätningen och målet.

I läget "Bara en sak idag" visar frontend bara hälsningen, nästa steg och Akut hjälp,
men svaret innehåller allt, så att "Visa mer" inte behöver ett nytt anrop.
"""

from datetime import date

from fastapi import APIRouter
from pydantic import BaseModel

from ..auth.deps import Authed
from ..core.measurements import gad7_status
from ..core.next_step import NextStepInput, PlanItem, next_step
from ..core.scoring import GAD7_BANDS, band
from ..models import UserSettings
from ..safety import evaluate
from .assessments import FindingOut
from .base import health_tx, today
from .program import ItemOut
from .state import (
    build_program,
    done_tasks,
    exercise_done_on,
    has_plan,
    lesson_progress,
    load_assessments,
    load_profile,
    logged_on,
    safety_context,
)

router = APIRouter(prefix="/api", tags=["home"])


class NextStepOut(BaseModel):
    kind: str
    key: str | None
    link: str | None
    title: str | None = None
    minutes: int | None = None


class LatestGad7Out(BaseModel):
    taken_on: date
    total: int
    band: int
    change: int | None


class WeekSummaryOut(BaseModel):
    n: int
    title: str
    goal: str
    items: list[ItemOut]


class HomeOut(BaseModel):
    name: str | None
    onboarded: bool
    themes: list[str]
    goal: str | None
    next_step: NextStepOut
    findings: list[FindingOut]
    week: WeekSummaryOut | None
    latest_gad7: LatestGad7Out | None
    logged_today: bool
    intro_hidden: bool


@router.get("/home")
async def home(session: Authed) -> HomeOut:
    async with health_tx(session) as u:
        profile = await load_profile(u)
        assessments = await load_assessments(u)
        progress = await lesson_progress(u)
        tasks = await done_tasks(u)
        logged = await logged_on(u, today())
        settings_row = await u.db.get(UserSettings, u.user_id)
        plan_written = await has_plan(u)
        worry_time_done = await exercise_done_on(u, "orostid", today())

    read = {k for k, p in progress.items() if p.completed_at}
    gad = [a for a in assessments if a.instrument == "gad7"]
    view = build_program(profile, read, tasks, [a.taken_on for a in gad], has_plan=plan_written)
    findings = evaluate(safety_context(assessments))
    current = view.current if view else None

    step = next_step(
        NextStepInput(
            crisis=any(f.severity == "crisis" for f in findings),
            has_program=view is not None,
            week=view.week if view else 1,
            plan=[PlanItem(i.key, i.kind, i.done, i.link) for i in (current.items if current else [])],
            has_any_gad7=bool(gad),
            gad7_open=gad7_status(gad[-1].taken_on if gad else None, today()).open,
            logged_today=logged,
            worry_time_done_today=worry_time_done,
        )
    )
    item = next((i for i in (current.items if current else []) if i.key == step.key), None)

    latest = None
    if gad:
        change = gad[-1].total - gad[-2].total if len(gad) > 1 else None
        latest = LatestGad7Out(
            taken_on=gad[-1].taken_on,
            total=gad[-1].total,
            band=band(gad[-1].total, GAD7_BANDS),
            change=change,
        )

    return HomeOut(
        name=profile.name,
        onboarded=profile.onboarded_at is not None,
        themes=profile.themes,
        goal=profile.goal,
        next_step=NextStepOut(
            kind=step.kind,
            key=step.key,
            link=step.link,
            title=item.title if item else None,
            minutes=item.minutes if item else None,
        ),
        findings=[FindingOut(**vars(f)) for f in findings],
        week=WeekSummaryOut(
            n=current.n,
            title=current.title,
            goal=current.goal,
            items=[ItemOut(**vars(i)) for i in current.items],
        )
        if current
        else None,
        latest_gad7=latest,
        logged_today=logged,
        intro_hidden=bool(settings_row and settings_row.intro_hidden),
    )
