"""Profil, teman, inställningar och välkomstflödet."""

import httpx
import pytest

from tests.conftest import FakeMailer
from tests.helpers import consent, csrf, login, onboard

pytestmark = pytest.mark.integration

HEALTH_GETS = [
    "/api/profile",
    "/api/settings",
    "/api/assessments",
    "/api/journal",
    "/api/program",
    "/api/home",
]


async def test_health_endpoints_require_login(client: httpx.AsyncClient) -> None:
    for path in HEALTH_GETS:
        assert (await client.get(path)).status_code == 401, path


async def test_health_endpoints_require_consent(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    for path in HEALTH_GETS:
        assert (await client.get(path)).status_code == 403, path
    r = await client.post("/api/journal", json={"intensity": 5}, headers=csrf(session))
    assert r.status_code == 403


async def test_revoked_consent_closes_health_features(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (await client.get("/api/profile")).status_code == 200
    r = await client.post("/api/consent/revoke", json={"kind": "health_data_art9"}, headers=csrf(session))
    assert r.status_code == 200
    assert (await client.get("/api/profile")).status_code == 403


async def test_profile_defaults_and_update(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    r = await client.get("/api/profile")
    assert r.json() == {
        "name": None,
        "themes": [],
        "goal": None,
        "age_18": True,
        "onboarded": False,
        "program_started_on": None,
    }
    r = await client.patch(
        "/api/profile",
        json={"name": "  Sam ", "themes": ["worry", "sleep"], "goal": "Sova bättre"},
        headers=csrf(session),
    )
    assert r.status_code == 200
    assert r.json()["name"] == "Sam"
    assert r.json()["themes"] == ["worry", "sleep"]
    # Tomt namn tas bort, övriga fält lämnas orörda.
    r = await client.patch("/api/profile", json={"name": ""}, headers=csrf(session))
    assert r.json()["name"] is None
    assert r.json()["goal"] == "Sova bättre"


@pytest.mark.parametrize(
    "body",
    [
        {"themes": []},
        {"themes": ["okänt"]},
        {"themes": ["worry", "worry"]},
        {"name": "x" * 41},
        {"goal": "x" * 201},
    ],
)
async def test_profile_validation(
    client: httpx.AsyncClient, mailer: FakeMailer, body: dict[str, object]
) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    assert (await client.patch("/api/profile", json=body, headers=csrf(session))).status_code == 422


async def test_onboarding_needs_themes_and_gad7(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await consent(client, session)
    h = csrf(session)
    assert (await client.post("/api/onboarding/complete", headers=h)).status_code == 409
    await client.patch("/api/profile", json={"themes": ["panic"]}, headers=h)
    assert (await client.post("/api/onboarding/complete", headers=h)).status_code == 409
    await client.post(
        "/api/assessments", json={"instrument": "gad7", "answers": [0] * 7, "function": 0}, headers=h
    )
    r = await client.post("/api/onboarding/complete", headers=h)
    assert r.status_code == 200
    assert r.json()["onboarded"] is True
    assert r.json()["program_started_on"] is not None


async def test_settings(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "a@example.se")
    await onboard(client, session)
    r = await client.get("/api/settings")
    assert r.json() == {
        "text_size": 0,
        "reduced_motion": False,
        "high_contrast": False,
        "one_thing_mode": "auto",
        "one_thing_active": True,  # de första 7 dagarna
        "intro_hidden": False,
        "worry_time": "18:00",
    }
    r = await client.patch(
        "/api/settings",
        json={"text_size": 2, "high_contrast": True, "one_thing_mode": "off"},
        headers=csrf(session),
    )
    assert r.json()["text_size"] == 2
    assert r.json()["high_contrast"] is True
    assert r.json()["one_thing_active"] is False
    assert (
        await client.patch("/api/settings", json={"text_size": 3}, headers=csrf(session))
    ).status_code == 422
