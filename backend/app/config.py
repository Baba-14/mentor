from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    database_url: str
    supabase_url: str = ""
    supabase_secret_key: str = ""
    app_url: str = "http://localhost:8000"
    cors_origins: str = "http://localhost:8000"
    # Email: SMTP (e.g. Gmail + App Password) takes priority over Resend.
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    resend_api_key: str = ""
    email_from: str = ""
    timezone: str = "Africa/Accra"

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def sender(self) -> str:
        if self.email_from:
            return self.email_from
        return f"MentorFlow <{self.smtp_user}>" if self.smtp_user else "MentorFlow <onboarding@resend.dev>"


@lru_cache
def get_settings() -> Settings:
    return Settings()
