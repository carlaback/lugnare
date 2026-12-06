"""Passkeys. Hela ceremonin med en riktig (virtuell) autentiserare testas i
e2e med Playwright. Här testas allt runt omkring."""

import os
import uuid

import httpx
import psycopg
import pytest

from tests.conftest import FakeMailer
from tests.helpers import csrf, login

pytestmark = pytest.mark.integration

FAKE_CREDENTIAL = {
    "id": "AAAA",
    "rawId": "AAAA",
    "type": "public-key",
    "response": {
        "clientDataJSON": "e30",
        "attestationObject": "AAAA",
        "authenticatorData": "AAAA",
        "signature": "AAAA",
    },
}


async def test_register_options_require_login(client: httpx.AsyncClient) -> None:
    assert (await client.post("/api/auth/passkeys/register/options")).status_code == 401


async def test_register_options_require_user_verification(
    client: httpx.AsyncClient, mailer: FakeMailer
) -> None:
    session = await login(client, mailer, "pk@example.se")
    r = await client.post("/api/auth/passkeys/register/options", headers=csrf(session))
    assert r.status_code == 200
    options = r.json()["options"]
    assert options["rp"]["id"] == "localhost"
    assert options["authenticatorSelection"]["userVerification"] == "required"
    assert options["authenticatorSelection"]["residentKey"] == "required"


async def test_garbage_registration_is_rejected(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    session = await login(client, mailer, "skrap@example.se")
    challenge_id = (await client.post("/api/auth/passkeys/register/options", headers=csrf(session))).json()[
        "challenge_id"
    ]
    r = await client.post(
        "/api/auth/passkeys/register/verify",
        json={"challenge_id": challenge_id, "credential": FAKE_CREDENTIAL},
        headers=csrf(session),
    )
    assert r.status_code == 400
    # Utmaningen är förbrukad även efter ett misslyckat försök.
    r = await client.post(
        "/api/auth/passkeys/register/verify",
        json={"challenge_id": challenge_id, "credential": FAKE_CREDENTIAL},
        headers=csrf(session),
    )
    assert r.status_code == 400


async def test_login_with_unknown_passkey_fails(client: httpx.AsyncClient) -> None:
    options = (await client.post("/api/auth/passkeys/login/options")).json()
    assert options["options"]["allowCredentials"] == []  # avslöjar inga konton
    r = await client.post(
        "/api/auth/passkeys/login/verify",
        json={"challenge_id": options["challenge_id"], "credential": FAKE_CREDENTIAL},
    )
    assert r.status_code == 400
    assert "lugnare_session" not in r.headers.get("set-cookie", "")


async def test_unknown_challenge_fails(client: httpx.AsyncClient) -> None:
    r = await client.post(
        "/api/auth/passkeys/login/verify",
        json={"challenge_id": str(uuid.uuid4()), "credential": FAKE_CREDENTIAL},
    )
    assert r.status_code == 400


async def test_cannot_delete_someone_elses_passkey(client: httpx.AsyncClient, mailer: FakeMailer) -> None:
    other = uuid.uuid4()
    passkey_id = uuid.uuid4()
    async with await psycopg.AsyncConnection.connect(
        os.environ["DATABASE_URL_AUTH"], autocommit=True
    ) as conn:
        await conn.execute("insert into auth.users (id, email) values (%s, 'annan@example.se')", (other,))
        await conn.execute(
            "insert into auth.passkeys (id, user_id, credential_id, public_key, device_type, backed_up) "
            "values (%s, %s, '\\x01', '\\x02', 'single_device', false)",
            (passkey_id, other),
        )
    session = await login(client, mailer, "angripare@example.se")
    r = await client.delete(f"/api/auth/passkeys/{passkey_id}", headers=csrf(session))
    assert r.status_code == 404
    assert (await client.get("/api/auth/passkeys")).json() == []
