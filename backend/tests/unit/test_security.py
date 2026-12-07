import uuid

import pytest

from lugnare_api.security.csrf import csrf_token_for, csrf_token_valid
from lugnare_api.security.ratelimit import slow_down
from lugnare_api.security.tokens import hash_token, new_token, pseudonym


def test_tokens_are_random_and_long() -> None:
    tokens = {new_token() for _ in range(100)}
    assert len(tokens) == 100
    assert all(len(t) >= 43 for t in tokens)


def test_hash_is_stable_and_not_the_token() -> None:
    t = new_token()
    assert hash_token(t) == hash_token(t)
    assert t.encode() not in hash_token(t)


def test_pseudonym_is_stable_and_keyed() -> None:
    uid = uuid.uuid4()
    assert pseudonym("k1" * 16, uid) == pseudonym("k1" * 16, uid)
    assert pseudonym("k1" * 16, uid) != pseudonym("k2" * 16, uid)
    assert str(uid) not in (pseudonym("k1" * 16, uid) or "")
    assert pseudonym("k1" * 16, None) is None


def test_csrf_token_bound_to_session() -> None:
    secret = "s" * 32
    token = csrf_token_for(secret, "session-a")
    assert csrf_token_valid(secret, "session-a", token)
    assert not csrf_token_valid(secret, "session-b", token)
    assert not csrf_token_valid("x" * 32, "session-a", token)
    assert not csrf_token_valid(secret, "session-a", None)
    assert not csrf_token_valid(secret, "session-a", "")


async def test_slow_down_backs_off(monkeypatch: pytest.MonkeyPatch) -> None:
    waits: list[float] = []

    async def fake_sleep(s: float) -> None:
        waits.append(s)

    monkeypatch.setattr("asyncio.sleep", fake_sleep)
    for failures in (1, 3, 4, 5, 10, 50):
        await slow_down(failures)
    assert waits == [0.2, 0.4, 5.0, 5.0]
