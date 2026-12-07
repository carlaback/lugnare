"""Fältkryptering: rätt nyckel och rätt AAD krävs, och manipulerad data upptäcks."""

import base64
import os
import uuid

import pytest

from lugnare_api.crypto import FieldCipher, LocalKeyProvider, aad_for, decrypt_json, encrypt_json
from lugnare_api.crypto.fields import DecryptionError


def test_roundtrip_json() -> None:
    cipher = FieldCipher(os.urandom(32))
    aad = aad_for("journal_entries", uuid.uuid4(), uuid.uuid4())
    value = {"topic": "Räkningen förfaller på fredag", "intensity": 6}
    blob = encrypt_json(cipher, value, aad)
    assert b"R\xc3\xa4kningen" not in blob
    assert decrypt_json(cipher, blob, aad) == value


def test_same_plaintext_gives_different_ciphertext() -> None:
    cipher = FieldCipher(os.urandom(32))
    aad = b"a"
    assert cipher.encrypt(b"samma", aad) != cipher.encrypt(b"samma", aad)


def test_wrong_aad_fails() -> None:
    cipher = FieldCipher(os.urandom(32))
    user = uuid.uuid4()
    blob = cipher.encrypt(b"hemligt", aad_for("journal_entries", user, 1))
    with pytest.raises(DecryptionError):
        cipher.decrypt(blob, aad_for("journal_entries", user, 2))  # annan rad
    with pytest.raises(DecryptionError):
        cipher.decrypt(blob, aad_for("journal_entries", uuid.uuid4(), 1))  # annan användare
    with pytest.raises(DecryptionError):
        cipher.decrypt(blob, aad_for("profiles", user, 1))  # annan tabell


def test_wrong_key_fails() -> None:
    blob = FieldCipher(os.urandom(32)).encrypt(b"hemligt", b"a")
    with pytest.raises(DecryptionError):
        FieldCipher(os.urandom(32)).decrypt(blob, b"a")


@pytest.mark.parametrize(
    "mutate", [lambda b: b[:-1] + bytes([b[-1] ^ 1]), lambda b: b"\x02" + b[1:], lambda b: b[:10]]
)
def test_tampered_or_unknown_format_fails(mutate: object) -> None:
    cipher = FieldCipher(os.urandom(32))
    blob = cipher.encrypt(b"hemligt", b"a")
    with pytest.raises(DecryptionError):
        cipher.decrypt(mutate(blob), b"a")  # type: ignore[operator]


def test_dek_must_be_32_bytes() -> None:
    with pytest.raises(ValueError, match="32 byte"):
        FieldCipher(b"kort")


async def test_local_provider_wraps_per_user() -> None:
    provider = LocalKeyProvider(os.urandom(32))
    user, other = uuid.uuid4(), uuid.uuid4()
    dek = os.urandom(32)
    wrapped = await provider.wrap(dek, user)
    assert dek not in wrapped
    assert await provider.unwrap(provider.kek_id, wrapped, user) == dek
    with pytest.raises(DecryptionError):
        # En DEK kan inte flyttas till en annan användare.
        await provider.unwrap(provider.kek_id, wrapped, other)
    with pytest.raises(DecryptionError):
        await provider.unwrap("annan-kek", wrapped, user)
    with pytest.raises(DecryptionError):
        await LocalKeyProvider(os.urandom(32)).unwrap(provider.kek_id, wrapped, user)


def test_local_provider_rejects_short_kek() -> None:
    with pytest.raises(ValueError, match="32 byte"):
        LocalKeyProvider(base64.b64decode("c2hvcnQ="))
