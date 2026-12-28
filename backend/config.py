import os
from datetime import timedelta


def _normalize_db_url(url: str) -> str:
    if url.startswith("postgresql://"):
        return "postgresql+psycopg2://" + url[len("postgresql://") :]
    return url


class Config:
    SQLALCHEMY_DATABASE_URI: str = _normalize_db_url(
        os.environ.get(
            "DATABASE_URL",
            "postgresql://lms_user:lms_pass@localhost:5432/smart_lms",
        )
    )
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False
    JWT_SECRET_KEY: str = os.environ.get(
        "JWT_SECRET_KEY",
        "dev-only-change-me-smart-lms-jwt-secret-key-2026",
    )
    JWT_ACCESS_TOKEN_EXPIRES: timedelta = timedelta(
        hours=int(os.environ.get("JWT_EXPIRES_HOURS", "24"))
    )


def get_llm_settings() -> dict[str, str | int]:
    raw_timeout = os.environ.get("LLM_TIMEOUT", "12").strip()
    try:
        timeout = int(raw_timeout)
    except ValueError:
        timeout = 12
    return {
        "provider": os.environ.get("LLM_PROVIDER", "auto").strip(),
        "api_key": os.environ.get("LLM_API_KEY", "").strip(),
        "model": os.environ.get("LLM_MODEL", "").strip(),
        "base_url": os.environ.get("LLM_BASE_URL", "").strip(),
        "timeout": timeout if timeout > 0 else 12,
        "openai_api_key": os.environ.get("OPENAI_API_KEY", "").strip(),
        "gemini_api_key": os.environ.get("GEMINI_API_KEY", "").strip(),
        "ollama_base_url": os.environ.get("OLLAMA_BASE_URL", "").strip(),
    }
