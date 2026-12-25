from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Course, Enrollment, Learner
from app.services.gap_analyzer import compute_gaps
from app.services.recommender import build_recommendations


def _compute_progress_percent(
    initial_gap_count: int | None, current_gap_count: int
) -> float:
    if initial_gap_count is None or initial_gap_count <= 0:
        return 100.0 if current_gap_count == 0 else 0.0
    closed = max(0, initial_gap_count - current_gap_count)
    return round(min(100.0, (closed / initial_gap_count) * 100.0), 1)


def build_report(learner: Learner) -> dict[str, Any]:
    gaps = compute_gaps(learner, persist_initial=True)
    recs = build_recommendations(learner, gaps=gaps)

    enrollments = db.session.scalars(
        select(Enrollment)
        .where(Enrollment.learner_id == learner.learner_id)
        .options(selectinload(Enrollment.course).selectinload(Course.skill))
        .order_by(Enrollment.enrollment_id)
    ).all()

    enrollment_items = [
        {
            "enrollment_id": e.enrollment_id,
            "course_id": e.course_id,
            "title": e.course.title,
            "skill_name": e.course.skill.skill_name,
            "status": e.status,
            "assessment_score": e.assessment_score,
        }
        for e in enrollments
    ]

    current_skills = [
        {
            "skill_id": ls.skill_id,
            "skill_name": ls.skill.skill_name,
            "proficiency": ls.proficiency,
            "verified": ls.verified,
        }
        for ls in sorted(learner.skills, key=lambda item: item.skill_id)
    ]

    return {
        "learner": {
            "learner_id": learner.learner_id,
            "name": learner.name,
            "email": learner.email,
            "target_role_id": learner.target_role_id,
            "target_role": learner.target_role.role_name
            if learner.target_role is not None
            else None,
        },
        "current_skills": current_skills,
        "gaps": gaps,
        "recommendations": {
            "gap_recommendations": recs["gap_recommendations"],
            "additional_courses": recs["additional_courses"],
        },
        "enrollments": enrollment_items,
        "progress_percent": _compute_progress_percent(
            learner.initial_gap_count, len(gaps)
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }
