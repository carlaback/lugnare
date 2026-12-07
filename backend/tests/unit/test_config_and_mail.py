import pytest
from pydantic import ValidationError

from lugnare_api.config import Settings
from lugnare_api.logging import _drop_sensitive
from lugnare_api.mail import magic_link_email, smtp_credentials

BASE = {
    "secret_key": "x" * 40,
    "pseudonym_key": "y" * 40,
    "database_url_app": "postgresql://a",
    "database_url_auth": "postgresql://b",
}


def test_production_requires_https() -> None:
    with pytest.raises(ValidationError, match="https"):
        Settings(app_env="production", public_url="http://lugnare.se", **BASE)  # type: ignore[arg-type]


def test_production_rejects_dev_secrets() -> None:
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(
            app_env="production",
            public_url="https://lugnare.se",
            **{**BASE, "secret_key": "dev-only-" + "x" * 32},  # type: ignore[arg-type]
        )


def test_short_secret_rejected() -> None:
    with pytest.raises(ValidationError):
        Settings(**{**BASE, "secret_key": "kort"})  # type: ignore[arg-type]


def test_cookie_name_uses_host_prefix_on_https() -> None:
    s = Settings(app_env="production", public_url="https://lugnare.se", **BASE)  # type: ignore[arg-type]
    assert s.session_cookie_name == "__Host-lugnare_session"


def test_magic_link_mail_is_neutral() -> None:
    subject, body = magic_link_email("https://lugnare.se/logga-in/verifiera#token=abc", 15)
    text = (subject + body).lower()
    for word in ("ångest", "oro", "gad", "depression", "hälsa", "diagnos"):
        assert word not in text


def test_log_processor_removes_sensitive_keys() -> None:
    event = {"event": "x", "email": "a@b.se", "token": "t", "route": "/api/me"}
    out = _drop_sensitive(None, "info", event)
    assert out["email"] == "[borttaget]"
    assert out["token"] == "[borttaget]"
    assert out["route"] == "/api/me"


def test_empty_smtp_credentials_mean_no_login() -> None:
    s = Settings(smtp_user="", smtp_password="", **BASE)  # type: ignore[arg-type]
    assert smtp_credentials(s) == (None, None)
    s = Settings(smtp_user="u", smtp_password="p", **BASE)  # type: ignore[arg-type]
    assert smtp_credentials(s) == ("u", "p")


def test_rate_limit_multiplier_locked_in_production() -> None:
    with pytest.raises(ValidationError, match="RATE_LIMIT_MULTIPLIER"):
        Settings(
            app_env="production",
            public_url="https://lugnare.se",
            rate_limit_multiplier=10,
            **BASE,  # type: ignore[arg-type]
        )
