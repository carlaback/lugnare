"""Inställningar från miljövariabler. Validering sker vid start, så att appen
aldrig kör med saknade eller osäkra värden."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=(REPO_ROOT / ".env"), extra="ignore")

    app_env: Literal["development", "test", "staging", "production"] = "development"

    # Adressen användaren ser i webbläsaren (frontend), utan avslutande snedstreck.
    # Används för länkar i mejl, Origin-kontroll och WebAuthn.
    public_url: str = "http://localhost:5173"

    secret_key: SecretStr = Field(min_length=32)  # signerar CSRF-token
    pseudonym_key: SecretStr = Field(min_length=32)  # HMAC för pseudonymer och rate limit-nycklar

    database_url_app: str
    database_url_auth: str
    # Läsrollen: revisionslogg och aggregerad statistik för admin. Ser aldrig hälsodata (D-040).
    database_url_readonly: str

    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_tls: bool = False
    smtp_user: str | None = None
    smtp_password: SecretStr | None = None
    mail_from: str = "Lugnare <hej@lugnare.local>"

    passkey_rp_id: str = "localhost"
    passkey_rp_name: str = "Lugnare"

    # Header som en betrodd proxy sätter med klientens IP. Tom = använd TCP-avsändaren.
    trusted_ip_header: str | None = None

    # Höjer alla rate limit-gränser. Bara för e2e-tester i CI, låst till 1 i staging och produktion.
    rate_limit_multiplier: int = Field(default=1, ge=1, le=1000)

    session_idle_minutes: int = 30
    session_absolute_hours: int = 12
    magic_link_ttl_minutes: int = 15

    content_dir: Path = REPO_ROOT / "content"

    # Fältkryptering (docs/DECISIONS.md D-027). "local" betyder att huvudnyckeln (KEK) ligger i
    # LOCAL_KEK. Det är bara tillåtet i development och test. Molnets KMS kopplas in när hosting
    # är vald, och fram till dess startar appen inte i staging eller produktion (crypto/keys.py).
    kms_provider: Literal["local"] = "local"
    local_kek: SecretStr | None = None  # 32 byte, base64: openssl rand -base64 32

    # Alla datum som "idag" och "vecka 2" räknas i den här tidszonen.
    timezone: str = "Europe/Stockholm"

    @property
    def is_https(self) -> bool:
        return self.public_url.startswith("https://")

    @property
    def session_cookie_name(self) -> str:
        # __Host- kräver Secure, ingen Domain och Path=/. Lokalt över http används ett vanligt namn.
        return "__Host-lugnare_session" if self.is_https else "lugnare_session"

    @model_validator(mode="after")
    def _production_must_be_safe(self) -> "Settings":
        if self.app_env in ("staging", "production"):
            if not self.is_https:
                raise ValueError("PUBLIC_URL måste vara https i staging och produktion")
            if "dev-only" in self.secret_key.get_secret_value():
                raise ValueError("SECRET_KEY har ett utvecklingsvärde")
            if "dev-only" in self.pseudonym_key.get_secret_value():
                raise ValueError("PSEUDONYM_KEY har ett utvecklingsvärde")
            if self.rate_limit_multiplier != 1:
                raise ValueError("RATE_LIMIT_MULTIPLIER måste vara 1 i staging och produktion")
        return self


@lru_cache
def get_settings() -> Settings:
    return Settings()
