"""Upplåsning av veckor.

Vecka 1 är öppen från start. Vecka n (n > 1) öppnas när båda villkoren gäller:
- alla lektioner i vecka n − 1 är lästa, och
- det har gått minst 7 · (n − 1) dagar sedan start.
Lektioner som inte är skrivna än räknas inte (vecka 2–4 kommer i milstolpe 3).
"""

from collections.abc import Container, Sequence
from dataclasses import dataclass
from datetime import date, timedelta


@dataclass(frozen=True)
class WeekLessons:
    n: int
    lessons: Sequence[str]  # bara lektioner som finns


def unlock_date(start: date, n: int) -> date:
    return start + timedelta(days=7 * (n - 1))


def week_open(weeks: Sequence[WeekLessons], n: int, start: date, today: date, read: Container[str]) -> bool:
    if n == 1:
        return True
    previous = weeks[n - 2]
    return all(k in read for k in previous.lessons) and today >= unlock_date(start, n)


def current_week(weeks: Sequence[WeekLessons], start: date, today: date, read: Container[str]) -> int:
    """Den senaste öppna veckan. Veckorna öppnas i ordning, så första stängda vecka avbryter."""
    current = 1
    for week in weeks[1:]:
        if not week_open(weeks, week.n, start, today, read):
            break
        current = week.n
    return current


def week_done(week: WeekLessons, read: Container[str]) -> bool:
    return all(k in read for k in week.lessons)
