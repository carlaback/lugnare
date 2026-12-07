"""Säkerhetsreglerna. Varje regel prövas på gränsvärdena, och modulen ska ha 100 % täckning."""

from datetime import date, timedelta

import pytest

from lugnare_api.safety import RULES, AssessmentPoint, SafetyContext, evaluate, exposure_check

D = date(2026, 12, 1)


def gad(*totals: int, function: int | None = 0) -> list[AssessmentPoint]:
    return [AssessmentPoint(D + timedelta(days=7 * i), t, function=function) for i, t in enumerate(totals)]


def phq(*item9: int) -> list[AssessmentPoint]:
    return [AssessmentPoint(D + timedelta(days=28 * i), 5, item9=v) for i, v in enumerate(item9)]


def ids(ctx: SafetyContext) -> list[str]:
    return [f.rule_id for f in evaluate(ctx)]


def test_every_rule_has_id_version_and_description() -> None:
    assert [r.id for r in RULES] == ["SR-001", "SR-002", "SR-003", "SR-004"]
    for rule in RULES:
        assert rule.version >= 1
        assert len(rule.description) > 20


def test_no_assessments_no_findings() -> None:
    assert evaluate(SafetyContext(gad7=[], phq9=[])) == []


# SR-001: PHQ-9 fråga 9 > 0


@pytest.mark.parametrize(("answer", "expected"), [(0, False), (1, True), (2, True), (3, True)])
def test_sr001_item9(answer: int, expected: bool) -> None:
    assert ("SR-001" in ids(SafetyContext(gad7=[], phq9=phq(answer)))) is expected


def test_sr001_uses_latest_phq9() -> None:
    assert "SR-001" not in ids(SafetyContext(gad7=[], phq9=phq(2, 0)))
    assert "SR-001" in ids(SafetyContext(gad7=[], phq9=phq(0, 1)))


def test_sr001_is_crisis_and_comes_first() -> None:
    findings = evaluate(SafetyContext(gad7=gad(16), phq9=phq(1)))
    assert findings[0].rule_id == "SR-001"
    assert findings[0].severity == "crisis"


def test_sr001_missing_item9_counts_as_zero() -> None:
    ctx = SafetyContext(gad7=[], phq9=[AssessmentPoint(D, 3, item9=None)])
    assert ids(ctx) == []


# SR-002 och SR-003: nivå och funktionsfråga


@pytest.mark.parametrize(
    ("total", "expected"),
    [
        (0, []),
        (4, []),
        (5, []),
        (9, []),
        (10, ["SR-003"]),
        (14, ["SR-003"]),
        (15, ["SR-002"]),
        (21, ["SR-002"]),
    ],
)
def test_gad7_levels(total: int, expected: list[str]) -> None:
    assert ids(SafetyContext(gad7=gad(total), phq9=[])) == expected


@pytest.mark.parametrize(
    ("function", "expected"), [(None, []), (0, []), (1, []), (2, ["SR-003"]), (3, ["SR-003"])]
)
def test_sr003_function_question(function: int | None, expected: list[str]) -> None:
    assert ids(SafetyContext(gad7=gad(4, function=function), phq9=[])) == expected


def test_sr002_replaces_sr003_when_severe_and_function_high() -> None:
    assert ids(SafetyContext(gad7=gad(18, function=3), phq9=[])) == ["SR-002"]


def test_levels_use_latest_gad7() -> None:
    assert ids(SafetyContext(gad7=gad(18, 4), phq9=[])) == []


# SR-004: tre stigande mätningar i rad


@pytest.mark.parametrize(
    ("totals", "expected"),
    [
        ((3, 5), False),  # bara två mätningar
        ((3, 5, 7), True),
        ((3, 5, 5), False),  # oförändrat bryter
        ((7, 5, 3), False),
        ((8, 3, 5, 7), True),  # bara de tre senaste räknas
        ((3, 5, 7, 6), False),
    ],
)
def test_sr004_trend(totals: tuple[int, ...], expected: bool) -> None:
    assert ("SR-004" in ids(SafetyContext(gad7=gad(*totals), phq9=[]))) is expected


def test_findings_sorted_by_severity() -> None:
    findings = evaluate(SafetyContext(gad7=gad(6, 8, 12), phq9=phq(1)))
    assert [f.rule_id for f in findings] == ["SR-001", "SR-003", "SR-004"]


# SR-005: skriven oroexponering


def test_sr005_needs_warning_and_recent_gad7() -> None:
    today = D + timedelta(days=3)
    ok = exposure_check(SafetyContext(gad7=gad(8), phq9=[]), today, warning_acknowledged=True)
    assert ok.allowed
    assert not ok.needs_warning_ack
    assert not ok.needs_recent_gad7

    no_ack = exposure_check(SafetyContext(gad7=gad(8), phq9=[]), today, warning_acknowledged=False)
    assert not no_ack.allowed
    assert no_ack.needs_warning_ack


@pytest.mark.parametrize(("days", "recent"), [(0, True), (7, True), (8, False)])
def test_sr005_gad7_age(days: int, recent: bool) -> None:
    check = exposure_check(SafetyContext(gad7=gad(8), phq9=[]), D + timedelta(days=days), True)
    assert check.allowed is recent
    assert check.needs_recent_gad7 is not recent


def test_sr005_without_gad7() -> None:
    check = exposure_check(SafetyContext(gad7=[], phq9=[]), D, True)
    assert not check.allowed
    assert check.needs_recent_gad7
