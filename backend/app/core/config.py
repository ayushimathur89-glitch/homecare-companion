from functools import lru_cache
from typing import List, Optional

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    environment: str = "development"
    database_url: str
    cors_origins: str = "http://localhost:5173"
    frontend_url: Optional[str] = None

    supabase_url: Optional[str] = None
    supabase_jwt_secret: Optional[str] = None
    supabase_jwt_audience: str = "authenticated"

    openai_api_key: Optional[str] = None
    openai_model: str = "gpt-4o-mini"
    ai_daily_request_limit: int = 40

    resend_api_key: Optional[str] = None
    email_from: str = "HomeCare Companion <onboarding@resend.dev>"

    @field_validator("database_url")
    @classmethod
    def normalise_db_url(cls, v: str) -> str:
        # Render / Supabase hand out postgres:// or postgresql:// URLs; use psycopg v3.
        if v.startswith("postgres://"):
            v = "postgresql://" + v[len("postgres://"):]
        if v.startswith("postgresql://"):
            v = "postgresql+psycopg://" + v[len("postgresql://"):]
        return v

    @field_validator("supabase_url")
    @classmethod
    def strip_slash(cls, v: Optional[str]) -> Optional[str]:
        return v.rstrip("/") if v else v

    @field_validator("supabase_jwt_secret", "openai_api_key", "frontend_url", "resend_api_key", mode="before")
    @classmethod
    def blank_to_none(cls, v):
        return v or None

    @model_validator(mode="after")
    def validate_production(self) -> "Settings":
        if "*" in self.cors_origin_list:
            raise ValueError("Wildcard '*' is not allowed in CORS_ORIGINS")
        if self.is_production and not self.supabase_url:
            raise ValueError("SUPABASE_URL must be configured in production")
        return self

    @property
    def cors_origin_list(self) -> List[str]:
        origins = [o.strip().rstrip("/") for o in self.cors_origins.split(",") if o.strip()]
        if self.frontend_url:
            clean = self.frontend_url.strip().rstrip("/")
            if clean and clean not in origins:
                origins.append(clean)
        return origins

    @property
    def ai_enabled(self) -> bool:
        return bool(self.openai_api_key)

    @property
    def email_enabled(self) -> bool:
        return bool(self.resend_api_key)

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
