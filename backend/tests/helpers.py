from typing import Any

import httpx

from tests.conftest import FakeMailer


async def login(client: httpx.AsyncClient, mailer: FakeMailer, email: str) -> dict[str, Any]:
    """Loggar in via magisk länk och returnerar sessionsinfo (med CSRF-token)."""
    r = await client.post("/api/auth/magic-link", json={"email": email})
    assert r.status_code == 202
    r = await client.post("/api/auth/magic-link/verify", json={"token": mailer.last_token()})
    assert r.status_code == 200, r.text
    r = await client.get("/api/auth/session")
    assert r.status_code == 200
    data: dict[str, Any] = r.json()
    return data


def csrf(session: dict[str, Any]) -> dict[str, str]:
    return {"X-CSRF-Token": session["csrf_token"]}


async def consent(client: httpx.AsyncClient, session: dict[str, Any]) -> None:
    version = (await client.get("/api/consent/text")).json()["version"]
    r = await client.post(
        "/api/consent",
        json={"age_confirmed": True, "health_data_consent": True, "text_version": version},
        headers=csrf(session),
    )
    assert r.status_code == 201, r.text


async def onboard(
    client: httpx.AsyncClient,
    session: dict[str, Any],
    themes: list[str] | None = None,
    gad7: list[int] | None = None,
) -> None:
    """Samtycke, teman, en GAD-7 och avslutat välkomstflöde."""
    await consent(client, session)
    h = csrf(session)
    r = await client.patch("/api/profile", json={"name": "Sam", "themes": themes or ["worry"]}, headers=h)
    assert r.status_code == 200, r.text
    r = await client.post(
        "/api/assessments", json={"instrument": "gad7", "answers": gad7 or [1] * 7, "function": 0}, headers=h
    )
    assert r.status_code == 201, r.text
    r = await client.post("/api/onboarding/complete", headers=h)
    assert r.status_code == 200, r.text
