from typing import Any

from flask_jwt_extended import create_access_token
from sqlalchemy import select
from werkzeug.exceptions import Forbidden
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models import Learner, User


def serialize_user(user: User) -> dict[str, Any]:
    return {
        "user_id": user.user_id,
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def _issue_token(user: User) -> str:
    return create_access_token(
        identity=str(user.user_id),
        additional_claims={"role": user.role, "email": user.email},
    )


def get_learner_id_for_user(user_id: int) -> int | None:
    return db.session.scalar(
        select(Learner.learner_id).where(Learner.user_id == user_id)
    )


def register_learner_user(
    full_name: str, email: str, password: str
) -> tuple[dict[str, Any] | None, str | None]:
    normalized_email = email.strip().lower()
    existing = db.session.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        return None, f"Account with email '{normalized_email}' already exists."

    user = User(
        full_name=full_name.strip(),
        email=normalized_email,
        password_hash=generate_password_hash(password),
        role="learner",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()

    existing_learner = db.session.scalar(
        select(Learner).where(Learner.email == normalized_email)
    )
    if existing_learner is not None and existing_learner.user_id is None:
        existing_learner.user_id = user.user_id
        learner_id = existing_learner.learner_id
    else:
        learner = Learner(
            name=full_name.strip(),
            email=normalized_email,
            user_id=user.user_id,
            target_role_id=None,
        )
        db.session.add(learner)
        db.session.flush()
        learner_id = learner.learner_id

    db.session.commit()
    return (
        {
            "token": _issue_token(user),
            "user": serialize_user(user),
            "learner_id": learner_id,
        },
        None,
    )


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    normalized_email = email.strip().lower()
    user = db.session.scalar(select(User).where(User.email == normalized_email))
    if user is None or not check_password_hash(user.password_hash, password):
        return None
    if not user.is_active:
        raise Forbidden("Account is deactivated. Contact an administrator.")

    return {
        "token": _issue_token(user),
        "user": serialize_user(user),
        "learner_id": get_learner_id_for_user(user.user_id),
    }


def get_current_user_payload(user_id: int) -> dict[str, Any] | None:
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return None
    return {
        "user": serialize_user(user),
        "learner_id": get_learner_id_for_user(user.user_id),
    }


def can_access_learner(user_id: int, target_learner_id: int) -> bool:
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return False
    if user.role in ("admin", "trainer"):
        return True
    owned_id = get_learner_id_for_user(user_id)
    return owned_id == target_learner_id
