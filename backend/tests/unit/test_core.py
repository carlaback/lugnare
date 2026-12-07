"""Poäng, upplåsning av veckor, låsning av mätningar och nästa steg."""

from datetime import date, timedelta

import pytest

from lugnare_api.core.measurements import gad7_status, is_followup, phq9_checkpoints, phq9_due
from lugnare_api.core.next_step import NextStepInput, PlanItem, next_step
from lugnare_api.core.program import WeekLessons, current_week, unlock_date, week_done, week_open
from lugnare_api.core.scoring import GAD7_BANDS, PHQ9_BANDS, band, total, validate_answers

START = date(2026, 12, 1)
WEEKS = [
    WeekLessons(1, ["a1", "a2"]),
    WeekLessons(2, ["b1", "b2"]),
    WeekLessons(3, ["c1"]),
    WeekLessons(4, []),
]


# Poäng


@pytest.mark.parametrize(
    ("score", "expected"), [(0, 0), (4, 0), (5, 1), (9, 1), (10, 2), (14, 2), (15, 3), (21, 3)]
)
def test_gad7_band(score: int, expected: int) -> None:
    assert band(score, GAD7_BANDS) == expected


def test_phq9_band_top() -> None:
    assert band(27, PHQ9_BANDS) == 4


def test_total_and_validation() -> None:
    assert total([1, 2, 3, 0, 0, 0, 1]) == 7
    validate_answers([0] * 7, 7)
    with pytest.raises(ValueError, match="7 svar"):
        validate_answers([0] * 6, 7)
    with pytest.raises(ValueError, match="0–3"):
        validate_answers([0, 0, 0, 0, 0, 0, 4], 7)


# Veckor


def test_week1_always_open() -> None:
    assert week_open(WEEKS, 1, START, START, set())


def test_week2_needs_lessons_and_seven_days() -> None:
    day7 = START + timedelta(days=7)
    assert not week_open(WEEKS, 2, START, day7, {"a1"})
    assert not week_open(WEEKS, 2, START, day7 - timedelta(days=1), {"a1", "a2"})
    assert week_open(WEEKS, 2, START, day7, {"a1", "a2"})
    assert unlock_date(START, 3) == START + timedelta(days=14)


def test_current_week_stops_at_first_closed() -> None:
    read = {"a1", "a2", "c1"}  # vecka 2 är inte läst
    assert current_week(WEEKS, START, START + timedelta(days=30), read) == 2
    assert current_week(WEEKS, START, START + timedelta(days=30), read | {"b1", "b2"}) == 4
    assert current_week(WEEKS, START, START, set()) == 1


def test_week_done() -> None:
    assert week_done(WEEKS[0], {"a1", "a2"})
    assert not week_done(WEEKS[0], {"a1"})
    assert week_done(WEEKS[3], set())


# Mätningar


def test_gad7_lock() -> None:
    assert gad7_status(None, START).open
    locked = gad7_status(START, START + timedelta(days=6))
    assert not locked.open
    assert locked.next_on == START + timedelta(days=7)
    assert gad7_status(START, START + timedelta(days=7)).open


def test_phq9_due_after_week4_and_followups() -> None:
    end = START + timedelta(days=28)
    assert phq9_checkpoints(START) == [end, end + timedelta(days=30), end + timedelta(days=90)]
    assert not phq9_due(None, [], end)
    assert not phq9_due(START, [START], end - timedelta(days=1))
    assert phq9_due(START, [START], end)
    assert not phq9_due(START, [START, end], end + timedelta(days=5))
    assert phq9_due(START, [START, end], end + timedelta(days=30))


def test_is_followup() -> None:
    assert not is_followup(None, START)
    assert not is_followup(START, START + timedelta(days=57))
    assert is_followup(START, START + timedelta(days=58))


# Nästa steg

PLAN = [
    PlanItem("l1", "lesson", True, "/lektion/l1"),
    PlanItem("l2", "lesson", False, "/lektion/l2"),
    PlanItem("t1", "task", False, "/dagbok"),
]


def base(**kw: object) -> NextStepInput:
    values: dict[str, object] = {
        "crisis": False,
        "has_program": True,
        "week": 1,
        "plan": PLAN,
        "has_any_gad7": True,
        "gad7_open": True,
        "logged_today": False,
        "worry_time_done_today": False,
    }
    values.update(kw)
    return NextStepInput(**values)  # type: ignore[arg-type]


def test_next_step_order() -> None:
    assert next_step(base(crisis=True)).kind == "crisis"
    step = next_step(base())
    assert (step.kind, step.key, step.link) == ("lesson", "l2", "/lektion/l2")

    all_read = [PlanItem("l1", "lesson", True, ""), PlanItem("t1", "task", False, "/dagbok")]
    assert next_step(base(plan=all_read)).kind == "gad7"
    assert next_step(base(plan=all_read, gad7_open=False)).kind == "journal"
    assert next_step(base(plan=all_read, has_any_gad7=False)).kind == "journal"
    assert next_step(base(plan=all_read, gad7_open=False, logged_today=True)).kind == "task"
    step = next_step(base(plan=all_read, gad7_open=False, logged_today=True, week=2))
    assert step.kind == "worry_time"
    done = [PlanItem("l1", "lesson", True, ""), PlanItem("t1", "task", True, "")]
    assert next_step(base(plan=done, gad7_open=False, logged_today=True)).kind == "done"


def test_next_step_without_program_skips_lessons_and_tasks() -> None:
    step = next_step(base(has_program=False, gad7_open=False, logged_today=True, week=3))
    assert step.kind == "done"
    assert next_step(base(has_program=False)).kind == "gad7"
