from typing import Any

from flask_jwt_extended import create_access_token
from sqlalchemy import select
from werkzeug.exceptions import Forbidden
from werkzeug.security import check_password_hash, generate_password_hash

from app.extensions import db
from app.models import Learner, Skill, TrainerProfile, TrainerQualification, User
from app.services.audit_service import log_action


def _serialize_trainer_profile(user: User) -> dict[str, Any] | None:
    if user.role != "trainer":
        return None
    profile = db.session.get(TrainerProfile, user.user_id)
    if profile is None:
        return None
    return {
        "specialization": profile.specialization,
        "experience_years": profile.experience_years,
    }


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


def register_trainer_user(
    full_name: str,
    email: str,
    password: str,
    trainer_profile: dict[str, Any],
    requested_qualifications: list[dict[str, Any]],
) -> tuple[dict[str, Any] | None, str | None, str | None]:
    normalized_email = email.strip().lower()
    existing = db.session.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        return None, "CONFLICT", f"Account with email '{normalized_email}' already exists."

    skill_ids = [item["skill_id"] for item in requested_qualifications]
    skills = db.session.scalars(
        select(Skill).where(Skill.skill_id.in_(skill_ids))
    ).all()
    skill_map = {s.skill_id: s for s in skills}
    missing = [sid for sid in skill_ids if sid not in skill_map]
    if missing:
        return None, "BAD_REQUEST", f"Unknown skill_id(s): {missing}."

    specialization = trainer_profile["specialization"].strip()
    experience_years = int(trainer_profile["experience_years"])

    user = User(
        full_name=full_name.strip(),
        email=normalized_email,
        password_hash=generate_password_hash(password),
        role="trainer",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()

    profile = TrainerProfile(
        user_id=user.user_id,
        specialization=specialization,
        experience_years=experience_years,
    )
    db.session.add(profile)

    skill_names: list[str] = []
    for item in requested_qualifications:
        sid = item["skill_id"]
        years = item.get("years_experience")
        db.session.add(
            TrainerQualification(
                user_id=user.user_id,
                skill_id=sid,
                proficiency=item.get("proficiency", "Intermediate"),
                years_experience=experience_years if years is None else int(years),
                status="pending",
                review_note=None,
            )
        )
        skill_names.append(skill_map[sid].skill_name)

    log_action(
        actor_user_id=user.user_id,
        action="trainer.self_register",
        entity_type="user",
        entity_id=user.user_id,
        details=(
            f"Trainer '{normalized_email}' self-registered "
            f"({specialization}, {experience_years} yrs); pending skills: "
            + ", ".join(skill_names)
        ),
    )
    db.session.commit()
    return (
        {
            "token": _issue_token(user),
            "user": serialize_user(user),
            "learner_id": None,
            "trainer_profile": {
                "specialization": profile.specialization,
                "experience_years": profile.experience_years,
            },
            "pending_qualifications_count": len(requested_qualifications),
        },
        None,
        None,
    )


def authenticate_user(email: str, password: str) -> dict[str, Any] | None:
    normalized_email = email.strip().lower()
    user = db.session.scalar(select(User).where(User.email == normalized_email))
    if user is None or not check_password_hash(user.password_hash, password):
        return None
    if not user.is_active:
        raise Forbidden("Account is deactivated. Contact an administrator.")

    payload: dict[str, Any] = {
        "token": _issue_token(user),
        "user": serialize_user(user),
        "learner_id": get_learner_id_for_user(user.user_id),
    }
    trainer_profile = _serialize_trainer_profile(user)
    if trainer_profile is not None:
        payload["trainer_profile"] = trainer_profile
    return payload


def get_current_user_payload(user_id: int) -> dict[str, Any] | None:
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return None
    payload: dict[str, Any] = {
        "user": serialize_user(user),
        "learner_id": get_learner_id_for_user(user.user_id),
    }
    trainer_profile = _serialize_trainer_profile(user)
    if trainer_profile is not None:
        payload["trainer_profile"] = trainer_profile
    return payload


def can_access_learner(user_id: int, target_learner_id: int) -> bool:
    user = db.session.get(User, user_id)
    if user is None or not user.is_active:
        return False
    if user.role in ("admin", "trainer"):
        return True
    owned_id = get_learner_id_for_user(user_id)
    return owned_id == target_learner_id
