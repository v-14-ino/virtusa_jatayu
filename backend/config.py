import os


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
