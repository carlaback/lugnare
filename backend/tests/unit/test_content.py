"""Innehållsfilerna i content/ ska följa schemat och reglerna för låg ork."""

import json

import pytest

from lugnare_api import content
from lugnare_api.config import get_settings

LESSON_FILES = sorted((get_settings().content_dir / "lessons").glob("*.sv.json"))


def test_themes() -> None:
    themes = content.themes()
    assert [t.key for t in themes.themes] == ["worry", "panic", "social", "health", "sleep"]
    # Bara worry har program i v1. Varje program som nämns ska finnas.
    assert [t.key for t in themes.themes if t.program] == ["worry"]
    for theme in themes.themes:
        if theme.program:
            assert content.program(theme.program).theme == theme.key


def test_instruments() -> None:
    gad7, phq9 = content.instrument("gad7"), content.instrument("phq9")
    assert len(gad7.items) == 7
    assert gad7.function is not None
    assert len(phq9.items) == 9
    assert phq9.function is None
    # PHQ-9 är inte kontrollerad ord för ord än (D-019) och får inte märkas som validerad av misstag.
    assert phq9.status == "NEEDS_VALIDATION"
    assert phq9.items[8].startswith("Tankar att det skulle vara bättre om du var död")


def test_program_weeks() -> None:
    prog = content.program("worry")
    assert [w.n for w in prog.weeks] == [1, 2, 3, 4]
    keys = [t.key for w in prog.weeks for t in w.tasks]
    assert len(keys) == len(set(keys))
    # Vecka 1 måste finnas skriven, resten kommer i milstolpe 3.
    assert all(content.lesson(k) for k in prog.week(1).lessons)


@pytest.mark.parametrize("path", LESSON_FILES, ids=lambda p: p.name)
def test_lessons_follow_low_energy_rules(path: object) -> None:
    data = json.loads(path.read_text(encoding="utf-8"))  # type: ignore[attr-defined]
    lesson = content.Lesson.model_validate(data)
    assert path.name == f"{lesson.key}.sv.json"  # type: ignore[attr-defined]
    assert len(lesson.summary) <= 3
    for card in lesson.cards:
        words = sum(len((b.text or " ".join(b.items or [])).split()) for b in card.blocks)
        assert words <= 60, f"{card.title}: {words} ord, högst 60 per kort"


def test_published_lesson_must_be_reviewed() -> None:
    data = json.loads(LESSON_FILES[0].read_text(encoding="utf-8"))
    data["status"] = "PUBLICERAD"
    with pytest.raises(ValueError, match="granskad"):
        content.Lesson.model_validate(data)


def test_exercises() -> None:
    ex = content.exercises()
    keys = [e.key for e in ex.exercises]
    assert len(keys) == 17  # D-013
    assert len(set(keys)) == 17
    theme_keys = content.themes().keys
    for e in ex.exercises:
        assert set(e.themes) <= theme_keys, e.key
        assert e.group in ex.groups
    # Varje tema har övningar, även de utan program (D-025).
    for theme in theme_keys:
        assert any(theme in e.themes for e in ex.exercises), theme
    # Veckorna pekar bara på övningar som finns.
    for week in content.program("worry").weeks:
        assert set(week.exercises) <= set(keys)
    # Skriven oroexponering har en varning (SR-005).
    exposure = ex.get("exponering")
    assert exposure is not None
    assert exposure.warning
    assert ex.get("konkret").evidence.level == "Begränsad"  # type: ignore[union-attr]  # D-013
