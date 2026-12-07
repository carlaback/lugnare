"""GAD-7 och PHQ-9: poäng, låsning och säkerhetsregler genom hela API:t."""

from datetime import timedelta

import httpx
import pytest

from lugnare_api.api import assessments as assessments_api
from lugnare_api.api import base
from tests.conftest import FakeMailer
from tests.helpers import consent, csrf, login, onboard

pytestmark = pytest.mark.integration


def gad7(answers: list[int], function: int = 0) -> dict[str, object]:
    return {"instrument": "gad7", "answers": answers, "function": function}


def phq9(item9: int) -> dict[str, object]:
    return {"instrument": "phq9", "answers": [1] * 8 + [item9]}


async def test_gad7_is_scored_and_locked_for_seven_days(
    client: httpx.AsyncClient, mailer: FakeMailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session, gad7=[2, 2, 1, 1, 1, 1, 1])
    st = (await client.get("/api/assessments")).json()
    assert [(p["total"], p["band"]) for p in st["gad7"]] == [(9, 1)]
    assert st["gad7_open"] is False
    assert st["gad7_next_on"] is not None

    r = await client.post("/api/assessments", json=gad7([0] * 7), headers=csrf(session))
    assert r.status_code == 409

    later = base.today() + timedelta(days=7)
    monkeypatch.setattr(assessments_api, "today", lambda: later)
    r = await client.post("/api/assessments", json=gad7([3] * 5 + [0, 0]), headers=csrf(session))
    assert r.status_code == 201
    assert r.json()["total"] == 15
    assert r.json()["band"] == 3
    assert [f["rule_id"] for f in r.json()["findings"]] == ["SR-002"]


@pytest.mark.parametrize(
    "body",
    [
        {"instrument": "gad7", "answers": [0] * 6, "function": 0},
        {"instrument": "gad7", "answers": [0] * 6 + [4], "function": 0},
        {"instrument": "gad7", "answers": [0] * 7, "function": 4},
        {"instrument": "phq9", "answers": [0] * 7},
        {"instrument": "phq9", "answers": [0] * 9, "function": 1},
        {"instrument": "pswq", "answers": [0] * 7},
    ],
)
async def test_invalid_answers(
    client: httpx.AsyncClient, mailer: FakeMailer, body: dict[str, object]
) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (await client.post("/api/assessments", json=body, headers=csrf(session))).status_code == 422


async def test_function_question_triggers_sr003(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    r = await client.post("/api/assessments", json=gad7([0] * 7, function=2), headers=csrf(session))
    assert [f["rule_id"] for f in r.json()["findings"]] == ["SR-003"]


async def test_phq9_item9_opens_crisis_everywhere(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    r = await client.post("/api/assessments", json=phq9(1), headers=h)
    assert r.status_code == 201
    assert r.json()["findings"][0] == {"rule_id": "SR-001", "rule_version": 1, "severity": "crisis"}

    await client.patch("/api/profile", json={"themes": ["worry"]}, headers=h)
    await client.post("/api/assessments", json=gad7([0] * 7), headers=h)
    await client.post("/api/onboarding/complete", headers=h)
    home = (await client.get("/api/home")).json()
    assert home["next_step"]["kind"] == "crisis"
    assert home["findings"][0]["rule_id"] == "SR-001"
    # Appen blockeras inte: dagboken går att använda.
    assert (await client.post("/api/journal", json={"intensity": 3}, headers=h)).status_code == 201


async def test_phq9_only_once_during_onboarding(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (await client.post("/api/assessments", json=phq9(0), headers=csrf(session))).status_code == 201
    assert (await client.post("/api/assessments", json=phq9(0), headers=csrf(session))).status_code == 409


async def test_phq9_due_after_week_four(
    client: httpx.AsyncClient, mailer: FakeMailer, monkeypatch: pytest.MonkeyPatch
) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    assert (await client.post("/api/assessments", json=phq9(0), headers=csrf(session))).status_code == 409
    later = base.today() + timedelta(days=28)
    monkeypatch.setattr(assessments_api, "today", lambda: later)
    assert (await client.get("/api/assessments")).json()["phq9_due"] is True
    assert (await client.post("/api/assessments", json=phq9(0), headers=csrf(session))).status_code == 201
    # Att den sedan inte är aktuell igen förrän vid uppföljningen testas i test_core.py,
    # eftersom databasen sätter den riktiga tiden på mätningen.
