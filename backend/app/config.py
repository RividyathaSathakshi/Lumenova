"""Settings read from environment variables. Secrets are never logged or returned."""
from __future__ import annotations

import os
from dataclasses import dataclass, field


def _list(value: str) -> list[str]:
    return [v.strip() for v in value.split(",") if v.strip()]


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", "sqlite:///./lumenova.db"))
    cors_origins: list[str] = field(
        default_factory=lambda: _list(os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:8080"))
    )
    cookie_secure: bool = field(default_factory=lambda: os.getenv("COOKIE_SECURE", "false").lower() == "true")
    session_days: int = field(default_factory=lambda: int(os.getenv("SESSION_DAYS", "14")))

    # Roboflow hosted inference
    roboflow_api_key: str = field(default_factory=lambda: os.getenv("ROBOFLOW_API_KEY", ""))
    roboflow_model: str = field(default_factory=lambda: os.getenv("ROBOFLOW_MODEL", "lumenova-strips/1"))
    roboflow_url: str = field(default_factory=lambda: os.getenv("ROBOFLOW_URL", "https://serverless.roboflow.com"))
    roboflow_timeout: float = field(default_factory=lambda: float(os.getenv("ROBOFLOW_TIMEOUT", "20")))
    roboflow_confidence: float = field(default_factory=lambda: float(os.getenv("ROBOFLOW_CONFIDENCE", "0.4")))

    # Gemini. The model id is configurable because model names change over time.
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", ""))
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash"))
    gemini_url: str = field(
        default_factory=lambda: os.getenv("GEMINI_URL", "https://generativelanguage.googleapis.com/v1beta")
    )
    gemini_timeout: float = field(default_factory=lambda: float(os.getenv("GEMINI_TIMEOUT", "30")))

    # Optional SMTP for password reset emails.
    smtp_host: str = field(default_factory=lambda: os.getenv("SMTP_HOST", ""))
    smtp_port: int = field(default_factory=lambda: int(os.getenv("SMTP_PORT", "587")))
    smtp_user: str = field(default_factory=lambda: os.getenv("SMTP_USER", ""))
    smtp_password: str = field(default_factory=lambda: os.getenv("SMTP_PASSWORD", ""))
    smtp_from: str = field(default_factory=lambda: os.getenv("SMTP_FROM", ""))
    public_url: str = field(default_factory=lambda: os.getenv("PUBLIC_URL", "http://localhost:8080"))

    max_upload_mb: float = field(default_factory=lambda: float(os.getenv("MAX_UPLOAD_MB", "8")))

    @property
    def roboflow_configured(self) -> bool:
        return bool(self.roboflow_api_key)

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key)

    @property
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host and self.smtp_from)


_settings: Settings | None = None


def get_settings() -> Settings:
    global _settings
    if _settings is None:
        _settings = Settings()
    return _settings


def reset_settings() -> None:
    """Used by tests after changing environment variables."""
    global _settings
    _settings = None
