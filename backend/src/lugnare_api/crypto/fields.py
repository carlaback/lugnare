"""Kryptering av enskilda fält med AES-256-GCM.

Format på en krypterad blob: version (1 byte) | nonce (12 byte) | chiffertext + tagg (16 byte).
Versionsbyten gör det möjligt att byta algoritm senare utan att gammal data blir oläsbar.
"""

import json
import os
from typing import Any
from uuid import UUID

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

FORMAT_V1 = 1
NONCE_BYTES = 12


class DecryptionError(Exception):
    """Fel nyckel, fel AAD eller manipulerad data. Skiljs inte åt med flit."""


def aad_for(table: str, user_id: UUID, row_id: object) -> bytes:
    """Associerad data som binder ett fält till tabell, användare och rad."""
    return f"lugnare:{table}:{user_id}:{row_id}".encode()


class FieldCipher:
    def __init__(self, dek: bytes) -> None:
        if len(dek) != 32:
            raise ValueError("DEK måste vara 32 byte")
        self._aead = AESGCM(dek)

    def encrypt(self, plaintext: bytes, aad: bytes) -> bytes:
        nonce = os.urandom(NONCE_BYTES)  # slumpad per fält, aldrig återanvänd
        return bytes([FORMAT_V1]) + nonce + self._aead.encrypt(nonce, plaintext, aad)

    def decrypt(self, blob: bytes, aad: bytes) -> bytes:
        if len(blob) < 1 + NONCE_BYTES + 16 or blob[0] != FORMAT_V1:
            raise DecryptionError
        nonce, ciphertext = blob[1 : 1 + NONCE_BYTES], blob[1 + NONCE_BYTES :]
        try:
            return self._aead.decrypt(nonce, ciphertext, aad)
        except Exception as exc:
            raise DecryptionError from exc


def encrypt_json(cipher: FieldCipher, value: Any, aad: bytes) -> bytes:
    return cipher.encrypt(json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode(), aad)


def decrypt_json(cipher: FieldCipher, blob: bytes, aad: bytes) -> Any:
    return json.loads(cipher.decrypt(blob, aad))
