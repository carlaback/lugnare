"""Användarnycklar (DEK) och huvudnyckeln (KEK).

KeyProvider är gränssnittet mot en KMS. Bara wrap och unwrap behövs, så huvudnyckeln
lämnar aldrig KMS:en i produktion. LocalKeyProvider håller huvudnyckeln i minnet och
är bara tillåten i development och test (config.py).
"""

import base64
import os
import time
from functools import lru_cache
from typing import Protocol
from uuid import UUID

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from .fields import DecryptionError, FieldCipher

DEK_CACHE_SECONDS = 60


class KeyProvider(Protocol):
    @property
    def kek_id(self) -> str: ...

    async def wrap(self, dek: bytes, user_id: UUID) -> bytes: ...

    async def unwrap(self, kek_id: str, wrapped: bytes, user_id: UUID) -> bytes: ...


class LocalKeyProvider:
    """KEK i en miljövariabel. Wrappar med AES-256-GCM och användar-id som AAD."""

    def __init__(self, kek: bytes, kek_id: str = "local-v1") -> None:
        if len(kek) != 32:
            raise ValueError("LOCAL_KEK måste vara 32 byte (base64)")
        self._aead = AESGCM(kek)
        self._kek_id = kek_id

    @property
    def kek_id(self) -> str:
        return self._kek_id

    async def wrap(self, dek: bytes, user_id: UUID) -> bytes:
        nonce = os.urandom(12)
        return nonce + self._aead.encrypt(nonce, dek, f"dek:{user_id}".encode())

    async def unwrap(self, kek_id: str, wrapped: bytes, user_id: UUID) -> bytes:
        if kek_id != self._kek_id:
            raise DecryptionError
        try:
            return self._aead.decrypt(wrapped[:12], wrapped[12:], f"dek:{user_id}".encode())
        except Exception as exc:
            raise DecryptionError from exc


class KeyConfigError(RuntimeError):
    pass


@lru_cache
def get_key_provider() -> KeyProvider:
    """Anropas vid start (main.py), så att appen vägrar starta utan en giltig nyckelkälla."""
    settings = get_settings()
    if settings.app_env not in ("development", "test"):
        raise KeyConfigError(
            "Ingen KMS är konfigurerad. LOCAL_KEK får bara användas i development och test (D-027)."
        )
    if settings.local_kek is None:
        raise KeyConfigError("LOCAL_KEK saknas. Skapa en med: openssl rand -base64 32")
    return LocalKeyProvider(base64.b64decode(settings.local_kek.get_secret_value()))


class UserKeys:
    """Hämtar eller skapar användarens DEK. Upplindade nycklar cachas kort i minnet,
    så att en sida med flera anrop inte går till KMS:en för varje anrop."""

    def __init__(self, provider: KeyProvider) -> None:
        self._provider = provider
        self._cache: dict[UUID, tuple[float, bytes]] = {}

    def forget(self, user_id: UUID) -> None:
        self._cache.pop(user_id, None)

    def clear(self) -> None:
        self._cache.clear()

    async def cipher(self, db: AsyncSession, user_id: UUID) -> FieldCipher:
        """Kräver en transaktion från app_tx(user_id), så att RLS bara visar användarens nyckel."""
        cached = self._cache.get(user_id)
        if cached and cached[0] > time.monotonic():
            return FieldCipher(cached[1])

        row = (
            await db.execute(
                text("select kek_id, wrapped_dek from app.user_keys where user_id = :u"), {"u": user_id}
            )
        ).first()
        if row is None:
            dek = os.urandom(32)
            wrapped = await self._provider.wrap(dek, user_id)
            inserted = (
                await db.execute(
                    text(
                        "insert into app.user_keys (user_id, kek_id, wrapped_dek) values (:u, :k, :w) "
                        "on conflict (user_id) do nothing returning user_id"
                    ),
                    {"u": user_id, "k": self._provider.kek_id, "w": wrapped},
                )
            ).first()
            if inserted is None:  # en samtidig request hann före, använd dess nyckel
                return await self.cipher(db, user_id)
        else:
            dek = await self._provider.unwrap(row.kek_id, row.wrapped_dek, user_id)

        self._cache[user_id] = (time.monotonic() + DEK_CACHE_SECONDS, dek)
        return FieldCipher(dek)


@lru_cache
def user_keys() -> UserKeys:
    return UserKeys(get_key_provider())
