"""När skattningarna är öppna.

- GAD-7 är öppen om ingen mätning finns eller om den senaste är minst 7 dagar gammal.
  Annars är den låst. Låsskärmen förklarar varför: att mäta ofta kan bli ett sätt att
  söka lugn.
- PHQ-9 görs vid start (frivilligt) och efter vecka 4, och sedan vid uppföljningen
  1 och 3 månader efter programmet.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, timedelta

GAD7_INTERVAL_DAYS = 7
PROGRAM_DAYS = 28
FOLLOWUP_DAYS = (30, 90)  # efter programmets slut


@dataclass(frozen=True)
class Gad7Status:
    open: bool
    next_on: date | None  # nästa datum mätningen öppnas, None om den redan är öppen


def gad7_status(last_taken_on: date | None, today: date) -> Gad7Status:
    if last_taken_on is None:
        return Gad7Status(open=True, next_on=None)
    next_on = last_taken_on + timedelta(days=GAD7_INTERVAL_DAYS)
    if today >= next_on:
        return Gad7Status(open=True, next_on=None)
    return Gad7Status(open=False, next_on=next_on)


def phq9_checkpoints(start: date) -> list[date]:
    """Efter vecka 4 och vid uppföljningarna."""
    end = start + timedelta(days=PROGRAM_DAYS)
    return [end] + [end + timedelta(days=d) for d in FOLLOWUP_DAYS]


def phq9_due(start: date | None, taken: Sequence[date], today: date) -> bool:
    """Om en PHQ-9 ska föreslås nu. Startmätningen är frivillig och föreslås inte igen."""
    if start is None:
        return False
    passed = [c for c in phq9_checkpoints(start) if today >= c]
    if not passed:
        return False
    latest = passed[-1]
    return not any(t >= latest for t in taken)


def is_followup(start: date | None, today: date) -> bool:
    return start is not None and today >= start + timedelta(days=PROGRAM_DAYS + FOLLOWUP_DAYS[0])
