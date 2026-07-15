"""Settings validation tests."""

import pytest
from pydantic import ValidationError

from back_ai.config import Settings, get_settings


def test_settings_loads_from_test_env() -> None:
    """Settings reads the test env (set in conftest) without error."""
    settings = get_settings()
    assert settings.internal_token
    assert settings.db_schema == "back_ai"


def test_settings_rejects_placeholder_internal_token(monkeypatch: pytest.MonkeyPatch) -> None:
    """A placeholder BACK_AI_INTERNAL_TOKEN fails validation fast."""
    monkeypatch.setenv("BACK_AI_INTERNAL_TOKEN", "replace-me-not-real")
    get_settings.cache_clear()
    try:
        with pytest.raises(ValidationError):
            Settings()
    finally:
        get_settings.cache_clear()
