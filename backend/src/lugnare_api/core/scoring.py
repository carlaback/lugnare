"""Poäng för GAD-7 och PHQ-9.

Banden (0–4, 5–9, 10–14, 15–21 för GAD-7) används för grafens zoner, för att välja en
mening om hur mycket plats oron tagit och i säkerhetsreglerna. De visas aldrig som en
etikett på användaren (docs/DECISIONS.md D-024).
"""

from collections.abc import Sequence

GAD7_ITEMS = 7
PHQ9_ITEMS = 9
GAD7_BANDS = (0, 5, 10, 15)
PHQ9_BANDS = (0, 5, 10, 15, 20)


def validate_answers(answers: Sequence[int], n_items: int) -> None:
    if len(answers) != n_items:
        raise ValueError(f"Förväntade {n_items} svar")
    if any(a not in (0, 1, 2, 3) for a in answers):
        raise ValueError("Varje svar ska vara 0–3")


def total(answers: Sequence[int]) -> int:
    return sum(answers)


def band(score: int, bands: Sequence[int]) -> int:
    """Index för det band poängen hamnar i. bands är nedre gränserna i stigande ordning."""
    return max(i for i, lower in enumerate(bands) if score >= lower)
