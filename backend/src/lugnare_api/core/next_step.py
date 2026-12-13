"""Ditt nästa steg på Hem: en sak i taget.

Ordningen kommer från kraven (PROMPT_claude_code.md, avsnitt 4):
1. krisstöd, om SR-001 gäller
2. oläst lektion i veckan
3. veckans GAD-7, om den är öppen och användaren har gjort minst en
4. dagens rad i dagboken
5. orostiden, från vecka 2
6. nästa ogjorda uppgift i veckans plan
7. klart för idag

Lektioner, orostid och uppgifter ingår bara om användaren har valt ett tema med program.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

Kind = Literal["crisis", "lesson", "gad7", "journal", "worry_time", "task", "done"]


@dataclass(frozen=True)
class PlanItem:
    key: str
    kind: Literal["lesson", "task"]
    done: bool
    link: str


@dataclass(frozen=True)
class NextStepInput:
    crisis: bool
    has_program: bool
    week: int
    plan: Sequence[PlanItem]  # lektioner först, sedan uppgifter, i veckans ordning
    has_any_gad7: bool
    gad7_open: bool
    logged_today: bool
    worry_time_done_today: bool


@dataclass(frozen=True)
class NextStep:
    kind: Kind
    key: str | None = None
    link: str | None = None


def next_step(i: NextStepInput) -> NextStep:
    if i.crisis:
        return NextStep("crisis")
    if i.has_program:
        lesson = next((p for p in i.plan if p.kind == "lesson" and not p.done), None)
        if lesson:
            return NextStep("lesson", lesson.key, lesson.link)
    if i.has_any_gad7 and i.gad7_open:
        return NextStep("gad7", link="/matningar")
    if not i.logged_today:
        return NextStep("journal", link="/dagbok")
    if i.has_program and i.week >= 2 and not i.worry_time_done_today:
        return NextStep("worry_time", link="/ovningar/orostid")
    if i.has_program:
        task = next((p for p in i.plan if p.kind == "task" and not p.done), None)
        if task:
            return NextStep("task", task.key, task.link)
    return NextStep("done", link="/ovningar")
