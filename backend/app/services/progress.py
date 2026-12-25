from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload
from werkzeug.exceptions import BadRequest

from app.extensions import db
from app.models import Course, Enrollment, Learner, LearnerSkill
from app.services.gap_analyzer import PROFICIENCY_RANK


def enroll_learner(
    learner_id: int, course_id: int
) -> tuple[dict[str, Any], bool]:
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
                "course_id": existing.course_id,
                "status": existing.status,
            },
            False,
        )

    course = db.session.get(Course, course_id)
    if (
        course is None
        or course.approval_status != "approved"
        or not course.is_visible
    ):
        raise BadRequest("Course is not available.")

    enrollment = Enrollment(
        learner_id=learner_id,
        course_id=course_id,
        status="Not Started",
        assessment_score=None,
    )
    db.session.add(enrollment)
    db.session.commit()
    return (
        {
            "enrollment_id": enrollment.enrollment_id,
            "course_id": enrollment.course_id,
            "status": enrollment.status,
        },
        True,
    )


def update_enrollment_progress(
    learner: Learner,
    course_id: int,
    status: str,
    assessment_score: int | None,
) -> dict[str, Any] | None:
    enrollment = db.session.scalar(
        select(Enrollment)
        .where(
            Enrollment.learner_id == learner.learner_id,
            Enrollment.course_id == course_id,
        )
        .options(selectinload(Enrollment.course).selectinload(Course.skill))
    )
    if enrollment is None:
        return None

    enrollment.status = status
    enrollment.assessment_score = assessment_score
    enrollment.updated_at = datetime.now(timezone.utc)

    course = enrollment.course
    if (
        status == "Completed"
        and assessment_score is not None
        and assessment_score >= course.pass_threshold
    ):
        existing_skill = db.session.scalar(
            select(LearnerSkill).where(
                LearnerSkill.learner_id == learner.learner_id,
                LearnerSkill.skill_id == course.skill_id,
            )
        )
        if existing_skill is None:
            db.session.add(
                LearnerSkill(
                    learner_id=learner.learner_id,
                    skill_id=course.skill_id,
                    proficiency=course.level,
                    verified=True,
                )
            )
        else:
            current_rank = PROFICIENCY_RANK.get(existing_skill.proficiency, 0)
            course_rank = PROFICIENCY_RANK.get(course.level, 0)
            if course_rank > current_rank:
                existing_skill.proficiency = course.level
            existing_skill.verified = True

    db.session.commit()
    return {
        "enrollment_id": enrollment.enrollment_id,
        "course_id": enrollment.course_id,
        "status": enrollment.status,
        "assessment_score": enrollment.assessment_score,
    }
