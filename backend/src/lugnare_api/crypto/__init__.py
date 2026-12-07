"""Fältkryptering med envelope encryption (docs/DECISIONS.md D-027).

- Varje användare har en egen datanyckel (DEK, 256 bitar) som bara lagras wrappad
  av huvudnyckeln (KEK) i en KMS. Se keys.py.
- Fält krypteras med AES-256-GCM. Associerad data (AAD) binder chiffertexten till
  tabell, användare och rad, så att den inte kan flyttas till en annan rad eller
  användare utan att dekrypteringen misslyckas. Se fields.py.
- När användaren raderas tas den wrappade DEK:en bort, och då går ingen data att
  läsa längre, inte heller i backuper (crypto-shredding).
"""

from .fields import FieldCipher, aad_for, decrypt_json, encrypt_json
from .keys import KeyProvider, LocalKeyProvider, UserKeys, get_key_provider, user_keys

__all__ = [
    "FieldCipher",
    "KeyProvider",
    "LocalKeyProvider",
    "UserKeys",
    "aad_for",
    "decrypt_json",
    "encrypt_json",
    "get_key_provider",
    "user_keys",
]
