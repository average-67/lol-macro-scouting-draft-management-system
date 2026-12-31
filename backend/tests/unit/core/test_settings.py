from typing import TYPE_CHECKING

from lol_draft.core import settings

if TYPE_CHECKING:
    import pytest


def test_the_database_address_comes_from_the_environment_and_has_a_local_default(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    assert settings.Settings.from_env().database_url == settings.DATABASE_URL
    monkeypatch.setenv("DATABASE_URL", "postgresql://db/lookout")
    assert settings.Settings.from_env().database_url == "postgresql://db/lookout"


def test_settings_read_the_prefixed_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LOL_DRAFT_PASSWORD", "pw")
    monkeypatch.setenv("LOL_DRAFT_CLIENT_IP_HEADER", "X-Real-IP")
    monkeypatch.setenv("LOL_DRAFT_CORS_ORIGINS", "https://a.example, https://b.example")
    monkeypatch.setenv("LOL_DRAFT_RATE_LIMIT", "7")
    monkeypatch.setenv("LOL_DRAFT_LOGOS_URL", "https://logos.example")
    s = settings.Settings.from_env()
    assert (s.password, s.cors_origins, s.rate_limit, s.logos_url) == (
        "pw",
        ("https://a.example", "https://b.example"),
        7,
        "https://logos.example",
    )
    assert s.client_ip_header == "x-real-ip"
    monkeypatch.delenv("LOL_DRAFT_CLIENT_IP_HEADER")
    assert settings.Settings.from_env().client_ip_header is None
