"""Application settings loaded from the environment via pydantic-settings."""

from functools import lru_cache

from pydantic import AliasChoices, Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PLACEHOLDER_PREFIX = "replace-me"


class Settings(BaseSettings):
    """Strongly-typed settings parsed from env / `.env` at startup.

    Service-infra fields map to ``BACK_AI_*`` env vars; the AI provider fields
    map to the ecosystem-standard ``AI_*`` names. Required values are enforced
    here (fail-fast): instantiation raises a structured validation error when a
    required value is missing or invalid.
    """

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    host: str = Field(default="127.0.0.1", validation_alias=AliasChoices("BACK_AI_HOST"))
    port: int = Field(default=8001, validation_alias=AliasChoices("BACK_AI_PORT"))

    database_url: str = Field(validation_alias=AliasChoices("BACK_AI_DATABASE_URL"))
    db_schema: str = Field(default="back_ai", validation_alias=AliasChoices("BACK_AI_DB_SCHEMA"))
    db_pool_size: int = Field(default=5, validation_alias=AliasChoices("BACK_AI_DB_POOL_SIZE"))
    db_max_overflow: int = Field(
        default=10, validation_alias=AliasChoices("BACK_AI_DB_MAX_OVERFLOW")
    )

    internal_token: str = Field(validation_alias=AliasChoices("BACK_AI_INTERNAL_TOKEN"))

    log_level: str = "INFO"

    ai_base_url: str = "http://localhost:11434/v1"
    ai_api_key: str = "ollama"
    ai_model: str = "llama3.1"
    ai_embedding_model: str = "nomic-embed-text"
    ai_timeout: float = Field(default=60.0, validation_alias=AliasChoices("AI_TIMEOUT"))

    @model_validator(mode="after")
    def _require_real_internal_token(self) -> "Settings":
        """Reject the placeholder internal token so misconfiguration fails fast."""
        if not self.internal_token or self.internal_token.startswith(PLACEHOLDER_PREFIX):
            raise ValueError("BACK_AI_INTERNAL_TOKEN must be set to a real secret")
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return the process-wide cached settings instance."""
    return Settings()
