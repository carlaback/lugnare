"""Säkerhetsregler för Lugnare.

Den här modulen är skriven för att en kliniker ska kunna granska den utan att läsa
resten av koden. Den har inga beroenden till databas eller webb, och varje regel har
ett id, en version, en beskrivning och egna tester (tests/unit/test_safety.py).
Testerna kräver 100 % täckning av modulen i CI.

Principer
- Reglerna är det enda ställe där appen agerar på skattningarna. De hänvisar till
  vården. De ställer ingen diagnos och väljer inget innehåll åt användaren. MDR: om
  reglerna någon gång skulle börja anpassa programmet efter svaren måste
  MDR-bedömningen göras om (docs/legal/MDR.md).
- Reglerna blockerar aldrig appen. Krisvyn öppnas, men allt annat går att använda.
- Reglerna räknas fram ur skattningarna vid varje anrop. Resultatet sparas inte i
  klartext, eftersom ett regel-id kan avslöja ett svar (docs/DECISIONS.md D-028).
- Texterna som visas för användaren finns i content/safety/rules.sv.json, med samma id.

Ändra en regel
Höj versionen, uppdatera beskrivningen och testerna, och låt en kliniker granska
ändringen innan den slås ihop.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

# Nivåer i stigande allvar. "crisis" öppnar krisvyn direkt.
Severity = Literal["care_trend", "care_also", "care_first", "crisis"]


@dataclass(frozen=True)
class AssessmentPoint:
    """En genomförd skattning, i den ordning de gjordes."""

    taken_on: date
    total: int
    function: int | None = None  # GAD-7: funktionsfrågan 0–3 (Inte alls … Påtagligt störande)
    item9: int | None = None  # PHQ-9: svaret på fråga 9, 0–3


@dataclass(frozen=True)
class SafetyContext:
    gad7: Sequence[AssessmentPoint]  # äldst först
    phq9: Sequence[AssessmentPoint]  # äldst först


@dataclass(frozen=True)
class Finding:
    rule_id: str
    rule_version: int
    severity: Severity


@dataclass(frozen=True)
class Rule:
    id: str
    version: int
    severity: Severity
    description: str
    applies: Callable[[SafetyContext], bool]


GAD7_SEVERE = 15
GAD7_MODERATE = 10
FUNCTION_MUCH = 2  # "Mycket". 3 är "Påtagligt störande".


def _latest(points: Sequence[AssessmentPoint]) -> AssessmentPoint | None:
    return points[-1] if points else None


def _sr001(ctx: SafetyContext) -> bool:
    latest = _latest(ctx.phq9)
    return latest is not None and (latest.item9 or 0) > 0


def _sr002(ctx: SafetyContext) -> bool:
    latest = _latest(ctx.gad7)
    return latest is not None and latest.total >= GAD7_SEVERE


def _sr003(ctx: SafetyContext) -> bool:
    latest = _latest(ctx.gad7)
    if latest is None or latest.total >= GAD7_SEVERE:
        return False  # vid 15 eller mer gäller SR-002, som är starkare
    return latest.total >= GAD7_MODERATE or (latest.function or 0) >= FUNCTION_MUCH


def _sr004(ctx: SafetyContext) -> bool:
    last3 = [p.total for p in ctx.gad7[-3:]]
    return len(last3) == 3 and last3[0] < last3[1] < last3[2]


RULES: tuple[Rule, ...] = (
    Rule(
        id="SR-001",
        version=1,
        severity="crisis",
        description=(
            "Senaste PHQ-9 har ett svar över 0 på fråga 9 (tankar på att det vore bättre att vara död "
            "eller att skada sig). Krisvyn öppnas direkt med 112, 1177, Mind Självmordslinjen och "
            "Hjälplinjen, och en återkommande rad om stöd visas på Hem tills en ny PHQ-9 har 0 på fråga 9. "
            "Appen blockeras inte."
        ),
        applies=_sr001,
    ),
    Rule(
        id="SR-002",
        version=1,
        severity="care_first",
        description="Senaste GAD-7 är 15 eller mer. Rekommendera kontakt med vården i första hand.",
        applies=_sr002,
    ),
    Rule(
        id="SR-003",
        version=1,
        severity="care_also",
        description=(
            "Senaste GAD-7 är 10–14, eller funktionsfrågan är Mycket eller Påtagligt störande. "
            "Rekommendera kontakt med vården också. Visas inte när SR-002 gäller."
        ),
        applies=_sr003,
    ),
    Rule(
        id="SR-004",
        version=1,
        severity="care_trend",
        description=(
            "GAD-7 har ökat tre mätningar i rad, det vill säga de tre senaste mätningarna är strikt "
            "stigande. Rekommendera kontakt med vården."
        ),
        applies=_sr004,
    ),
)


def evaluate(ctx: SafetyContext) -> list[Finding]:
    """Alla regler som gäller, allvarligast först."""
    order = {"crisis": 0, "care_first": 1, "care_also": 2, "care_trend": 3}
    found = [Finding(r.id, r.version, r.severity) for r in RULES if r.applies(ctx)]
    return sorted(found, key=lambda f: order[f.severity])


# --- SR-005: skriven oroexponering ----------------------------------------------------

SR005_ID = "SR-005"
SR005_VERSION = 1
EXPOSURE_GAD7_MAX_AGE_DAYS = 7


@dataclass(frozen=True)
class ExposureCheck:
    allowed: bool
    needs_warning_ack: bool
    needs_recent_gad7: bool


def exposure_check(ctx: SafetyContext, today: date, warning_acknowledged: bool) -> ExposureCheck:
    """SR-005: skriven oroexponering kräver att användaren har läst och bekräftat varningen
    (inte vid trauma, självmordstankar eller svår nedstämdhet) och har gjort en GAD-7 de
    senaste 7 dagarna."""
    latest = _latest(ctx.gad7)
    recent = latest is not None and today - latest.taken_on <= timedelta(days=EXPOSURE_GAD7_MAX_AGE_DAYS)
    return ExposureCheck(
        allowed=recent and warning_acknowledged,
        needs_warning_ack=not warning_acknowledged,
        needs_recent_gad7=not recent,
    )
