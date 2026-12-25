import os


class Config:
    SQLALCHEMY_DATABASE_URI: str = os.environ.get(
        "DATABASE_URL",
        "postgresql://lms_user:lms_pass@localhost:5432/smart_lms",
    )
    SQLALCHEMY_TRACK_MODIFICATIONS: bool = False
