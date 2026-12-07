"""Skattningar: GAD-7 och PHQ-9.

- GAD-7 är låst i 7 dagar efter varje mätning (core/measurements.py). Försöket att spara
  en ny under låstiden avvisas även om frontend skulle släppa igenom det.
- PHQ-9 görs vid start (frivilligt) och när den är aktuell igen efter vecka 4.
- Svaren krypteras. Svaret skickar tillbaka poäng, band och vilka säkerhetsregler som
  gäller. Banden visas aldrig som etikett (D-024).
"""

from datetime import date
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete

from .. import content
from ..auth.deps import Authed
from ..core.measurements import gad7_status, is_followup, phq9_due
from ..core.scoring import GAD7_BANDS, PHQ9_BANDS, band, validate_answers
from ..models import Assessment, Draft
from ..safety import evaluate
from .base import health_tx, today
from .state import AssessmentData, load_assessments, load_profile, safety_context

router = APIRouter(prefix="/api", tags=["assessments"])

Instrument = Literal["gad7", "phq9"]


class FindingOut(BaseModel):
    rule_id: str
    rule_version: int
    severity: str


class PointOut(BaseModel):
    id: str
    taken_on: date
    total: int
    band: int
    function: int | None = None


class StatusOut(BaseModel):
    gad7: list[PointOut]
    phq9: list[PointOut]
    gad7_open: bool
    gad7_next_on: date | None
    phq9_due: bool
    findings: list[FindingOut]


class AssessmentIn(BaseModel):
    instrument: Instrument
    answers: list[int] = Field(min_length=7, max_length=9)
    function: int | None = Field(default=None, ge=0, le=3)


class SavedOut(BaseModel):
    total: int
    band: int
    findings: list[FindingOut]


def _point(a: AssessmentData) -> PointOut:
    bands = GAD7_BANDS if a.instrument == "gad7" else PHQ9_BANDS
    return PointOut(
        id=str(a.id), taken_on=a.taken_on, total=a.total, band=band(a.total, bands), function=a.function
    )


def _findings(assessments: list[AssessmentData]) -> list[FindingOut]:
    return [FindingOut(**vars(f)) for f in evaluate(safety_context(assessments))]


def _status(assessments: list[AssessmentData], start: date | None) -> StatusOut:
    gad = [a for a in assessments if a.instrument == "gad7"]
    phq = [a for a in assessments if a.instrument == "phq9"]
    gs = gad7_status(gad[-1].taken_on if gad else None, today())
    return StatusOut(
        gad7=[_point(a) for a in gad],
        phq9=[_point(a) for a in phq],
        gad7_open=gs.open,
        gad7_next_on=gs.next_on,
        phq9_due=phq9_due(start, [a.taken_on for a in phq], today()),
        findings=_findings(assessments),
    )


@router.get("/assessments")
async def get_assessments(session: Authed) -> StatusOut:
    async with health_tx(session) as u:
        assessments = await load_assessments(u)
        profile = await load_profile(u)
    return _status(assessments, profile.start)


@router.post("/assessments", status_code=status.HTTP_201_CREATED)
async def save_assessment(body: AssessmentIn, session: Authed) -> SavedOut:
    instrument = content.instrument(body.instrument)
    try:
        validate_answers(body.answers, len(instrument.items))
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    if body.instrument == "phq9" and body.function is not None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "PHQ-9 har ingen funktionsfråga")

    async with health_tx(session) as u:
        profile = await load_profile(u)
        assessments = await load_assessments(u)
        st = _status(assessments, profile.start)
        onboarding = profile.onboarded_at is None
        same = [a for a in assessments if a.instrument == body.instrument]

        if body.instrument == "gad7" and not st.gad7_open:
            raise HTTPException(status.HTTP_409_CONFLICT, "Nästa mätning öppnar senare.")
        if body.instrument == "phq9" and not (st.phq9_due or (onboarding and not same)):
            raise HTTPException(status.HTTP_409_CONFLICT, "Humörfrågorna är inte aktuella nu.")

        context = (
            "onboarding" if onboarding else "followup" if is_followup(profile.start, today()) else "weekly"
        )
        row_id = uuid4()
        u.db.add(
            Assessment(
                id=row_id,
                user_id=u.user_id,
                instrument=body.instrument,
                context=context,
                payload=u.seal("assessments", row_id, {"answers": body.answers, "function": body.function}),
            )
        )
        await u.db.execute(delete(Draft).where(Draft.key == body.instrument))
        await u.db.flush()
        assessments = await load_assessments(u)

    total = sum(body.answers)
    bands = GAD7_BANDS if body.instrument == "gad7" else PHQ9_BANDS
    return SavedOut(total=total, band=band(total, bands), findings=_findings(assessments))
