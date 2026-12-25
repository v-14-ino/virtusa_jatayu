from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import (
    Course,
    Enrollment,
    Learner,
    Role,
    RoleSkill,
    Skill,
    TrainerProfile,
    TrainerQualification,
    User,
)
from app.services.audit_service import log_action
from app.services.gap_analyzer import PROFICIENCY_RANK, compute_gaps


class GovernanceError(Exception):
    def __init__(self, code: str, message: str, status: int) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def _serialize_qualification(row: TrainerQualification) -> dict[str, Any]:
    return {
        "skill_id": row.skill_id,
        "skill_name": row.skill.skill_name,
        "proficiency": row.proficiency,
        "years_experience": row.years_experience,
        "status": row.status,
        "review_note": row.review_note,
    }


def _get_trainer_qual_map(
    user_id: int, approved_only: bool = False
) -> dict[int, TrainerQualification]:
    stmt = (
        select(TrainerQualification)
        .where(TrainerQualification.user_id == user_id)
        .options(selectinload(TrainerQualification.skill))
    )
    if approved_only:
        stmt = stmt.where(TrainerQualification.status == "approved")
    rows = db.session.scalars(stmt).all()
    return {row.skill_id: row for row in rows}


def get_trainer_profile_payload(user_id: int) -> dict[str, Any]:
    profile = db.session.get(TrainerProfile, user_id)
    quals = list_qualifications(user_id)
    return {
        "specialization": profile.specialization if profile else None,
        "experience_years": profile.experience_years if profile else 0,
        "qualifications": quals,
    }


def _serialize_trainer_course(course: Course) -> dict[str, Any]:
    return {
        "course_id": course.course_id,
        "title": course.title,
        "skill_id": course.skill_id,
        "skill_name": course.skill.skill_name if course.skill else None,
        "level": course.level,
        "duration_hours": course.duration_hours,
        "course_type": course.course_type,
        "approval_status": course.approval_status,
        "is_visible": course.is_visible,
        "review_note": course.review_note,
        "description": course.description,
        "pass_threshold": course.pass_threshold,
        "created_at": course.created_at.isoformat() if course.created_at else None,
    }


def list_qualifications(user_id: int) -> list[dict[str, Any]]:
    rows = db.session.scalars(
        select(TrainerQualification)
        .where(TrainerQualification.user_id == user_id)
        .options(selectinload(TrainerQualification.skill))
        .order_by(TrainerQualification.skill_id)
    ).all()
    return [_serialize_qualification(r) for r in rows]


def list_assignable_courses(user_id: int) -> list[dict[str, Any]]:
    qual_ids = set(_get_trainer_qual_map(user_id, approved_only=True).keys())
    if not qual_ids:
        return []
    rows = db.session.scalars(
        select(Course)
        .where(
            Course.approval_status == "approved",
            Course.is_visible.is_(True),
            Course.skill_id.in_(list(qual_ids)),
        )
        .options(selectinload(Course.skill))
        .order_by(Course.course_id)
    ).all()
    return [
        {
            "course_id": c.course_id,
            "title": c.title,
            "skill_id": c.skill_id,
            "skill_name": c.skill.skill_name,
            "level": c.level,
            "duration_hours": c.duration_hours,
            "course_type": c.course_type,
        }
        for c in rows
    ]


def list_own_courses(user_id: int) -> list[dict[str, Any]]:
    rows = db.session.scalars(
        select(Course)
        .where(Course.created_by_user_id == user_id)
        .options(selectinload(Course.skill))
        .order_by(Course.course_id.desc())
    ).all()
    return [_serialize_trainer_course(c) for c in rows]


def _validate_trainer_skill_and_level(
    user_id: int, skill_id: int, level: str
) -> Skill:
    skill = db.session.get(Skill, skill_id)
    if skill is None:
        raise GovernanceError("BAD_REQUEST", f"Skill {skill_id} not found.", 400)

    qual_map = _get_trainer_qual_map(user_id)
    qual = qual_map.get(skill_id)
    if qual is None:
        raise GovernanceError(
            "FORBIDDEN",
            f"Trainer is not qualified for skill '{skill.skill_name}'.",
            403,
        )
    if qual.status != "approved":
        raise GovernanceError(
            "FORBIDDEN",
            "Trainer qualification is not approved for this skill.",
            403,
        )

    if PROFICIENCY_RANK.get(level, 99) > PROFICIENCY_RANK.get(qual.proficiency, 0):
        raise GovernanceError(
            "BAD_REQUEST",
            f"Course level '{level}' exceeds trainer qualification '{qual.proficiency}'.",
            400,
        )
    return skill


def create_trainer_course(
    actor_user_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    skill = _validate_trainer_skill_and_level(
        actor_user_id, payload["skill_id"], payload["level"]
    )
    course = Course(
        title=payload["title"],
        skill_id=skill.skill_id,
        level=payload["level"],
        duration_hours=payload["duration_hours"],
        pass_threshold=payload.get("pass_threshold", 60),
        course_type=payload["course_type"],
        category=skill.category,
        description=payload.get("description"),
        created_by_user_id=actor_user_id,
        approval_status="pending",
        is_visible=False,
        review_note=None,
    )
    db.session.add(course)
    db.session.flush()

    log_action(
        actor_user_id=actor_user_id,
        action="course.create",
        entity_type="course",
        entity_id=course.course_id,
        details=f"Created pending course '{course.title}' ({skill.skill_name}, {course.level})",
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(Course)
        .where(Course.course_id == course.course_id)
        .options(selectinload(Course.skill))
    )
    assert refreshed is not None
    return _serialize_trainer_course(refreshed)


def update_trainer_course(
    actor_user_id: int, course_id: int, payload: dict[str, Any]
) -> dict[str, Any]:
    course = db.session.scalar(
        select(Course)
        .where(Course.course_id == course_id)
        .options(selectinload(Course.skill))
    )
    if course is None:
        raise GovernanceError("NOT_FOUND", f"Course {course_id} not found.", 404)

    if course.created_by_user_id != actor_user_id:
        raise GovernanceError(
            "FORBIDDEN", "Not authorized to edit another user's course.", 403
        )

    if course.approval_status not in ("pending", "rejected"):
        raise GovernanceError(
            "FORBIDDEN", "Approved courses cannot be edited by trainers.", 403
        )

    skill = _validate_trainer_skill_and_level(
        actor_user_id, payload["skill_id"], payload["level"]
    )
    was_rejected = course.approval_status == "rejected"

    course.title = payload["title"]
    course.skill_id = skill.skill_id
    course.level = payload["level"]
    course.duration_hours = payload["duration_hours"]
    course.course_type = payload["course_type"]
    course.category = skill.category
    course.description = payload.get("description")
    course.pass_threshold = payload.get("pass_threshold", 60)
    course.is_visible = False

    if was_rejected:
        course.approval_status = "pending"
        course.review_note = None

    log_action(
        actor_user_id=actor_user_id,
        action="course.update",
        entity_type="course",
        entity_id=course.course_id,
        details=(
            f"Resubmitted rejected course '{course.title}'"
            if was_rejected
            else f"Updated pending course '{course.title}'"
        ),
    )
    db.session.commit()

    refreshed = db.session.scalar(
        select(Course)
        .where(Course.course_id == course.course_id)
        .options(selectinload(Course.skill))
    )
    assert refreshed is not None
    return _serialize_trainer_course(refreshed)


def list_learners_summary() -> list[dict[str, Any]]:
    learners = db.session.scalars(
        select(Learner)
        .options(
            selectinload(Learner.user),
            selectinload(Learner.target_role)
            .selectinload(Role.required_skills)
            .selectinload(RoleSkill.skill),
            selectinload(Learner.skills),
        )
        .order_by(Learner.learner_id)
    ).all()

    items: list[dict[str, Any]] = []
    for learner in learners:
        gaps = compute_gaps(learner, persist_initial=False)
        initial = learner.initial_gap_count
        if initial is not None and initial > 0:
            closed = max(0, initial - len(gaps))
            progress_pct = round(min(100.0, (closed / initial) * 100.0), 1)
        else:
            progress_pct = 0.0

        items.append(
            {
                "learner_id": learner.learner_id,
                "name": learner.name,
                "email": learner.email,
                "target_role": learner.target_role.role_name
                if learner.target_role
                else None,
                "is_active": learner.user.is_active if learner.user else True,
                "gaps_count": len(gaps),
                "progress_pct": progress_pct,
            }
        )
    return items


def assign_course_to_learner(
    actor_user_id: int, learner_id: int, course_id: int
) -> tuple[dict[str, Any], bool]:
    learner = db.session.scalar(
        select(Learner)
        .where(Learner.learner_id == learner_id)
        .options(selectinload(Learner.user))
    )
    if learner is None:
        raise GovernanceError("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    if learner.user is not None and not learner.user.is_active:
        raise GovernanceError("BAD_REQUEST", "Learner account is inactive.", 400)

    course = db.session.scalar(
        select(Course)
        .where(Course.course_id == course_id)
        .options(selectinload(Course.skill))
    )
    if course is None:
        raise GovernanceError("NOT_FOUND", f"Course {course_id} not found.", 404)
    if course.approval_status != "approved" or not course.is_visible:
        raise GovernanceError("BAD_REQUEST", "Course is not available.", 400)

    qual_map = _get_trainer_qual_map(actor_user_id)
    qual = qual_map.get(course.skill_id)
    if qual is None:
        raise GovernanceError(
            "FORBIDDEN",
            f"Trainer is not qualified to assign courses for '{course.skill.skill_name}'.",
            403,
        )
    if qual.status != "approved":
        raise GovernanceError(
            "FORBIDDEN",
            "Trainer qualification is not approved for this skill.",
            403,
        )

    existing = db.session.scalar(
        select(Enrollment).where(
            Enrollment.learner_id == learner_id,
            Enrollment.course_id == course_id,
        )
    )
    if existing is not None:
        return (
            {
                "enrollment_id": existing.enrollment_id,
                "learner_id": existing.learner_id,
                "course_id": existing.course_id,
                "status": existing.status,
                "assigned_by_user_id": existing.assigned_by_user_id,
                "assigned_at": existing.assigned_at.isoformat()
                if existing.assigned_at
                else None,
            },
            False,
        )

    now = datetime.now(timezone.utc)
    enrollment = Enrollment(
        learner_id=learner_id,
        course_id=course_id,
        status="Not Started",
        assessment_score=None,
        assigned_by_user_id=actor_user_id,
        assigned_at=now,
    )
    db.session.add(enrollment)
    db.session.flush()

    log_action(
        actor_user_id=actor_user_id,
        action="course.assign",
        entity_type="enrollment",
        entity_id=enrollment.enrollment_id,
        details=f"Assigned course '{course.title}' to learner #{learner_id}",
    )
    db.session.commit()
    return (
        {
            "enrollment_id": enrollment.enrollment_id,
            "learner_id": enrollment.learner_id,
            "course_id": enrollment.course_id,
            "status": enrollment.status,
            "assigned_by_user_id": enrollment.assigned_by_user_id,
            "assigned_at": enrollment.assigned_at.isoformat()
            if enrollment.assigned_at
            else None,
        },
        True,
    )
