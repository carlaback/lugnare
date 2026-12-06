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
