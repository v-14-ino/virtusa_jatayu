from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import selectinload
from werkzeug.security import generate_password_hash

from app.extensions import db
from app.models import (
    AuditLog,
    Course,
    Enrollment,
    Learner,
    Role,
    Skill,
    TrainerProfile,
    TrainerQualification,
    User,
)
from app.services.audit_service import log_action
from app.services.trainer_service import GovernanceError


def _serialize_audit_entry(entry: AuditLog) -> dict[str, Any]:
    return {
        "id": entry.id,
        "actor_user_id": entry.actor_user_id,
        "actor_email": entry.actor.email if entry.actor else None,
        "actor_name": entry.actor.full_name if entry.actor else None,
        "action": entry.action,
        "entity_type": entry.entity_type,
        "entity_id": entry.entity_id,
        "details": entry.details,
        "created_at": entry.created_at.isoformat() if entry.created_at else None,
    }


def _serialize_trainer_qual(q: TrainerQualification) -> dict[str, Any]:
    return {
        "skill_id": q.skill_id,
        "skill_name": q.skill.skill_name,
        "proficiency": q.proficiency,
        "years_experience": q.years_experience,
        "status": q.status,
        "review_note": q.review_note,
    }


def _serialize_trainer(user: User) -> dict[str, Any]:
    profile = user.trainer_profile
    return {
        "user_id": user.user_id,
        "full_name": user.full_name,
        "email": user.email,
        "role": user.role,
        "is_active": user.is_active,
        "specialization": profile.specialization if profile else None,
        "experience_years": profile.experience_years if profile else 0,
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "qualifications": [
            _serialize_trainer_qual(q)
            for q in sorted(user.qualifications, key=lambda item: item.skill_id)
        ],
    }


def _serialize_admin_learner(learner: Learner) -> dict[str, Any]:
    return {
        "learner_id": learner.learner_id,
        "name": learner.name,
        "email": learner.email,
        "user_id": learner.user_id,
        "target_role_id": learner.target_role_id,
        "target_role": learner.target_role.role_name
        if learner.target_role
        else None,
        "is_active": learner.user.is_active if learner.user else True,
        "created_at": learner.created_at.isoformat() if learner.created_at else None,
    }


def _serialize_admin_course(course: Course) -> dict[str, Any]:
    return {
        "course_id": course.course_id,
        "title": course.title,
        "skill_id": course.skill_id,
        "skill_name": course.skill.skill_name if course.skill else None,
        "level": course.level,
        "duration_hours": course.duration_hours,
        "course_type": course.course_type,
        "pass_threshold": course.pass_threshold,
        "description": course.description,
        "approval_status": course.approval_status,
        "is_visible": course.is_visible,
        "review_note": course.review_note,
        "created_by_user_id": course.created_by_user_id,
        "creator_name": course.creator.full_name if course.creator else None,
        "creator_email": course.creator.email if course.creator else None,
        "created_at": course.created_at.isoformat() if course.created_at else None,
    }


def _validate_qualifications(
    qualifications: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    deduped: dict[int, dict[str, Any]] = {}
    for item in qualifications:
        deduped[item["skill_id"]] = item

    if deduped:
        valid_ids = set(
            db.session.scalars(
                select(Skill.skill_id).where(Skill.skill_id.in_(list(deduped.keys())))
            ).all()
        )
        missing = [sid for sid in deduped if sid not in valid_ids]
        if missing:
            raise GovernanceError(
                "BAD_REQUEST", f"Unknown skill_id(s): {missing}.", 400
            )
    return list(deduped.values())


def get_overview() -> dict[str, Any]:
    users_total = db.session.scalar(select(func.count(User.user_id))) or 0
    trainers_active = (
        db.session.scalar(
            select(func.count(User.user_id)).where(
                User.role == "trainer", User.is_active.is_(True)
            )
        )
        or 0
    )
    trainers_inactive = (
        db.session.scalar(
            select(func.count(User.user_id)).where(
                User.role == "trainer", User.is_active.is_(False)
            )
        )
        or 0
    )
    learners_active = (
        db.session.scalar(
            select(func.count(User.user_id)).where(
                User.role == "learner", User.is_active.is_(True)
            )
        )
        or 0
    )
    learners_inactive = (
        db.session.scalar(
            select(func.count(User.user_id)).where(
                User.role == "learner", User.is_active.is_(False)
            )
        )
        or 0
    )
    courses_pending = (
        db.session.scalar(
            select(func.count(Course.course_id)).where(
                Course.approval_status == "pending"
            )
        )
        or 0
    )
    courses_approved = (
        db.session.scalar(
            select(func.count(Course.course_id)).where(
                Course.approval_status == "approved"
            )
        )
        or 0
    )
    courses_rejected = (
        db.session.scalar(
            select(func.count(Course.course_id)).where(
                Course.approval_status == "rejected"
            )
        )
        or 0
    )
    courses_visible = (
        db.session.scalar(
            select(func.count(Course.course_id)).where(Course.is_visible.is_(True))
        )
        or 0
    )
    enrollments_total = (
        db.session.scalar(select(func.count(Enrollment.enrollment_id))) or 0
    )

    recent_logs = db.session.scalars(
        select(AuditLog)
        .options(selectinload(AuditLog.actor))
        .order_by(AuditLog.id.desc())
        .limit(10)
    ).all()

    return {
        "users_total": users_total,
        "trainers_active": trainers_active,
        "trainers_inactive": trainers_inactive,
        "learners_active": learners_active,
        "learners_inactive": learners_inactive,
        "courses_pending": courses_pending,
        "courses_approved": courses_approved,
        "courses_rejected": courses_rejected,
        "courses_visible": courses_visible,
        "enrollments_total": enrollments_total,
        "recent_audit": [_serialize_audit_entry(row) for row in recent_logs],
    }


def list_trainers() -> list[dict[str, Any]]:
    rows = db.session.scalars(
        select(User)
        .where(User.role == "trainer")
        .options(
            selectinload(User.trainer_profile),
            selectinload(User.qualifications).selectinload(
                TrainerQualification.skill
            ),
        )
        .order_by(User.user_id)
    ).all()
    return [_serialize_trainer(u) for u in rows]


def create_trainer(
    actor_user_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    email = payload["email"].strip().lower()
    if db.session.scalar(select(User).where(User.email == email)) is not None:
        raise GovernanceError(
            "CONFLICT", f"Account with email '{email}' already exists.", 409
        )

    quals = _validate_qualifications(payload.get("qualifications", []))
    specialization = payload.get("specialization") or "General Instructor"
    experience_years = payload.get("experience_years")
    resolved_exp = 0 if experience_years is None else int(experience_years)

    trainer = User(
        full_name=payload["full_name"],
        email=email,
        password_hash=generate_password_hash(payload["password"]),
        role="trainer",
        is_active=True,
    )
    db.session.add(trainer)
    db.session.flush()

    db.session.add(
        TrainerProfile(
            user_id=trainer.user_id,
            specialization=specialization,
            experience_years=resolved_exp,
        )
    )

    for q in quals:
        db.session.add(
            TrainerQualification(
                user_id=trainer.user_id,
                skill_id=q["skill_id"],
                proficiency=q["proficiency"],
                years_experience=q.get("years_experience", 0),
                status="approved",
                review_note=None,
            )
        )

    log_action(
        actor_user_id=actor_user_id,
        action="trainer.create",
        entity_type="user",
        entity_id=trainer.user_id,
        details=f"Created trainer '{trainer.email}' ({specialization}, {resolved_exp} yrs) with {len(quals)} qualification(s)",
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(User)
        .where(User.user_id == trainer.user_id)
        .options(
            selectinload(User.trainer_profile),
            selectinload(User.qualifications).selectinload(
                TrainerQualification.skill
            ),
        )
    )
    assert refreshed is not None
    return _serialize_trainer(refreshed)


def update_trainer(
    actor_user_id: int, user_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    trainer = db.session.scalar(
        select(User)
        .where(User.user_id == user_id, User.role == "trainer")
        .options(
            selectinload(User.trainer_profile),
            selectinload(User.qualifications).selectinload(
                TrainerQualification.skill
            ),
        )
    )
    if trainer is None:
        raise GovernanceError("NOT_FOUND", f"Trainer {user_id} not found.", 404)

    changes: list[str] = []
    if payload.get("full_name") is not None:
        trainer.full_name = payload["full_name"]
        changes.append("full_name")
    if payload.get("email") is not None:
        new_email = payload["email"].strip().lower()
        if new_email != trainer.email:
            dup = db.session.scalar(
                select(User).where(User.email == new_email, User.user_id != user_id)
            )
            if dup is not None:
                raise GovernanceError(
                    "CONFLICT", f"Email '{new_email}' is already in use.", 409
                )
            trainer.email = new_email
            changes.append("email")
    if payload.get("is_active") is not None:
        trainer.is_active = payload["is_active"]
        changes.append(f"is_active={trainer.is_active}")

    spec_in = payload.get("specialization")
    exp_in = payload.get("experience_years")
    if spec_in is not None or exp_in is not None:
        if trainer.trainer_profile is None:
            trainer.trainer_profile = TrainerProfile(
                user_id=trainer.user_id,
                specialization=spec_in or "General Instructor",
                experience_years=0 if exp_in is None else int(exp_in),
            )
            changes.append("trainer_profile_created")
        else:
            if spec_in is not None:
                trainer.trainer_profile.specialization = spec_in
                changes.append("specialization")
            if exp_in is not None:
                trainer.trainer_profile.experience_years = int(exp_in)
                changes.append(f"experience_years={int(exp_in)}")

    if payload.get("qualifications") is not None:
        quals = _validate_qualifications(payload["qualifications"])
        for existing in list(trainer.qualifications):
            db.session.delete(existing)
        db.session.flush()
        for q in quals:
            db.session.add(
                TrainerQualification(
                    user_id=trainer.user_id,
                    skill_id=q["skill_id"],
                    proficiency=q["proficiency"],
                    years_experience=q.get("years_experience", 0),
                    status="approved",
                    review_note=None,
                )
            )
        changes.append(f"qualifications={len(quals)}")

    log_action(
        actor_user_id=actor_user_id,
        action="trainer.update",
        entity_type="user",
        entity_id=trainer.user_id,
        details=f"Updated trainer '{trainer.email}': {', '.join(changes) or 'no changes'}",
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(User)
        .where(User.user_id == user_id)
        .options(
            selectinload(User.trainer_profile),
            selectinload(User.qualifications).selectinload(
                TrainerQualification.skill
            ),
        )
    )
    assert refreshed is not None
    return _serialize_trainer(refreshed)


def decide_trainer_qualification(
    actor_user_id: int,
    user_id: int,
    skill_id: int,
    decision: str,
    note: str | None = None,
) -> dict[str, Any]:
    qual = db.session.scalar(
        select(TrainerQualification)
        .where(
            TrainerQualification.user_id == user_id,
            TrainerQualification.skill_id == skill_id,
        )
        .options(
            selectinload(TrainerQualification.user),
            selectinload(TrainerQualification.skill),
        )
    )
    if qual is None or qual.user is None or qual.user.role != "trainer":
        raise GovernanceError(
            "NOT_FOUND",
            f"Qualification for trainer {user_id} and skill {skill_id} not found.",
            404,
        )

    if decision == "approve":
        qual.status = "approved"
        qual.review_note = None
        action_name = "trainer.qualification.approve"
        details = (
            f"Approved qualification '{qual.skill.skill_name}' "
            f"for trainer '{qual.user.email}'"
        )
    elif decision == "reject":
        final_note = note or "Rejected"
        qual.status = "rejected"
        qual.review_note = final_note
        action_name = "trainer.qualification.reject"
        details = (
            f"Rejected qualification '{qual.skill.skill_name}' "
            f"for trainer '{qual.user.email}': {final_note}"
        )
    else:
        raise GovernanceError("BAD_REQUEST", "Invalid decision.", 400)

    log_action(
        actor_user_id=actor_user_id,
        action=action_name,
        entity_type="trainer_qualification",
        entity_id=qual.id,
        details=details,
    )
    db.session.commit()
    return _serialize_trainer_qual(qual)


def list_admin_learners() -> list[dict[str, Any]]:
    rows = db.session.scalars(
        select(Learner)
        .options(selectinload(Learner.user), selectinload(Learner.target_role))
        .order_by(Learner.learner_id)
    ).all()
    return [_serialize_admin_learner(row) for row in rows]


def create_admin_learner(
    actor_user_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    email = payload["email"].strip().lower()
    if (
        db.session.scalar(select(User).where(User.email == email)) is not None
        or db.session.scalar(select(Learner).where(Learner.email == email))
        is not None
    ):
        raise GovernanceError(
            "CONFLICT", f"Account with email '{email}' already exists.", 409
        )

    target_role_id = payload.get("target_role_id")
    if target_role_id is not None and db.session.get(Role, target_role_id) is None:
        raise GovernanceError("NOT_FOUND", f"Role {target_role_id} not found.", 404)

    user = User(
        full_name=payload["full_name"],
        email=email,
        password_hash=generate_password_hash(payload["password"]),
        role="learner",
        is_active=True,
    )
    db.session.add(user)
    db.session.flush()

    learner = Learner(
        name=payload["full_name"],
        email=email,
        user_id=user.user_id,
        target_role_id=target_role_id,
    )
    db.session.add(learner)
    db.session.flush()

    log_action(
        actor_user_id=actor_user_id,
        action="learner.create",
        entity_type="learner",
        entity_id=learner.learner_id,
        details=f"Created learner '{learner.email}'",
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(Learner)
        .where(Learner.learner_id == learner.learner_id)
        .options(selectinload(Learner.user), selectinload(Learner.target_role))
    )
    assert refreshed is not None
    return _serialize_admin_learner(refreshed)


def update_admin_learner(
    actor_user_id: int, learner_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    learner = db.session.scalar(
        select(Learner)
        .where(Learner.learner_id == learner_id)
        .options(selectinload(Learner.user), selectinload(Learner.target_role))
    )
    if learner is None:
        raise GovernanceError("NOT_FOUND", f"Learner {learner_id} not found.", 404)

    changes: list[str] = []
    if payload.get("name") is not None:
        learner.name = payload["name"]
        if learner.user is not None:
            learner.user.full_name = payload["name"]
        changes.append("name")

    if payload.get("email") is not None:
        new_email = payload["email"].strip().lower()
        if new_email != learner.email:
            dup_learner = db.session.scalar(
                select(Learner).where(
                    Learner.email == new_email, Learner.learner_id != learner_id
                )
            )
            dup_user = db.session.scalar(
                select(User).where(
                    User.email == new_email,
                    User.user_id != (learner.user_id or -1),
                )
            )
            if dup_learner is not None or dup_user is not None:
                raise GovernanceError(
                    "CONFLICT", f"Email '{new_email}' is already in use.", 409
                )
            learner.email = new_email
            if learner.user is not None:
                learner.user.email = new_email
            changes.append("email")

    if payload.get("target_role_id") is not None:
        new_role_id = payload["target_role_id"]
        if db.session.get(Role, new_role_id) is None:
            raise GovernanceError(
                "NOT_FOUND", f"Role {new_role_id} not found.", 404
            )
        if learner.target_role_id != new_role_id:
            learner.target_role_id = new_role_id
            learner.initial_gap_count = None
            changes.append(f"target_role_id={new_role_id}")

    if payload.get("is_active") is not None and learner.user is not None:
        learner.user.is_active = payload["is_active"]
        changes.append(f"is_active={learner.user.is_active}")

    log_action(
        actor_user_id=actor_user_id,
        action="learner.update",
        entity_type="learner",
        entity_id=learner.learner_id,
        details=f"Updated learner #{learner.learner_id}: {', '.join(changes) or 'no changes'}",
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(Learner)
        .where(Learner.learner_id == learner_id)
        .options(selectinload(Learner.user), selectinload(Learner.target_role))
    )
    assert refreshed is not None
    return _serialize_admin_learner(refreshed)


def list_admin_courses(
    status_filter: str | None = None, visible_filter: bool | None = None
) -> list[dict[str, Any]]:
    stmt = (
        select(Course)
        .options(selectinload(Course.skill), selectinload(Course.creator))
        .order_by(Course.course_id.desc())
    )
    if status_filter:
        stmt = stmt.where(Course.approval_status == status_filter)
    if visible_filter is not None:
        stmt = stmt.where(Course.is_visible.is_(visible_filter))
    rows = db.session.scalars(stmt).all()
    return [_serialize_admin_course(c) for c in rows]


def decide_course_approval(
    actor_user_id: int, course_id: int, decision: str, note: str | None = None
) -> dict[str, Any]:
    course = db.session.scalar(
        select(Course)
        .where(Course.course_id == course_id)
        .options(selectinload(Course.skill), selectinload(Course.creator))
    )
    if course is None:
        raise GovernanceError("NOT_FOUND", f"Course {course_id} not found.", 404)

    if decision == "approve":
        if course.approval_status not in ("pending", "rejected"):
            raise GovernanceError(
                "BAD_REQUEST",
                f"Cannot approve course with status '{course.approval_status}'.",
                400,
            )
        course.approval_status = "approved"
        course.is_visible = True
        course.review_note = None
        action_name = "course.approve"
        details = f"Approved course '{course.title}'"
    elif decision == "reject":
        if course.approval_status != "pending":
            raise GovernanceError(
                "BAD_REQUEST",
                f"Cannot reject course with status '{course.approval_status}'. Only pending courses may be rejected.",
                400,
            )
        course.approval_status = "rejected"
        course.is_visible = False
        course.review_note = note
        action_name = "course.reject"
        details = f"Rejected course '{course.title}'" + (f": {note}" if note else "")
    else:
        raise GovernanceError("BAD_REQUEST", "Invalid decision.", 400)

    log_action(
        actor_user_id=actor_user_id,
        action=action_name,
        entity_type="course",
        entity_id=course.course_id,
        details=details,
    )
    db.session.commit()
    return _serialize_admin_course(course)


def toggle_course_visibility(
    actor_user_id: int, course_id: int, is_visible: bool
) -> dict[str, Any]:
    course = db.session.scalar(
        select(Course)
        .where(Course.course_id == course_id)
        .options(selectinload(Course.skill), selectinload(Course.creator))
    )
    if course is None:
        raise GovernanceError("NOT_FOUND", f"Course {course_id} not found.", 404)

    if course.approval_status != "approved":
        raise GovernanceError(
            "BAD_REQUEST",
            "Visibility can only be changed for approved courses.",
            400,
        )

    course.is_visible = is_visible
    log_action(
        actor_user_id=actor_user_id,
        action="course.visibility",
        entity_type="course",
        entity_id=course.course_id,
        details=f"Set course '{course.title}' is_visible={is_visible}",
    )
    db.session.commit()
    return _serialize_admin_course(course)


def list_audit_logs(limit: int = 100) -> list[dict[str, Any]]:
    bounded = max(1, min(limit, 500))
    rows = db.session.scalars(
        select(AuditLog)
        .options(selectinload(AuditLog.actor))
        .order_by(AuditLog.id.desc())
        .limit(bounded)
    ).all()
    return [_serialize_audit_entry(row) for row in rows]
