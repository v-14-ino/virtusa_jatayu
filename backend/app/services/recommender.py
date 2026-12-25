from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Course, Enrollment, Learner
from app.services.gap_analyzer import PROFICIENCY_RANK, compute_gaps


def build_recommendations(
    learner: Learner,
    gaps: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    resolved_gaps = (
        gaps if gaps is not None else compute_gaps(learner, persist_initial=True)
    )
    gap_skill_ids = {g["skill_id"] for g in resolved_gaps}

    completed_course_ids = set(
        db.session.scalars(
            select(Enrollment.course_id).where(
                Enrollment.learner_id == learner.learner_id,
                Enrollment.status == "Completed",
            )
        ).all()
    )

    all_courses = db.session.scalars(
        select(Course)
        .where(Course.approval_status == "approved", Course.is_visible.is_(True))
        .options(selectinload(Course.skill))
    ).all()

    available_courses = [
        c for c in all_courses if c.course_id not in completed_course_ids
    ]

    gap_recommendations: list[dict[str, Any]] = []
    gap_course_ids: set[int] = set()

    for gap in resolved_gaps:
        matching = [
            c
            for c in available_courses
            if c.skill_id == gap["skill_id"] and c.course_type == "core"
        ]
        matching.sort(
            key=lambda c: (PROFICIENCY_RANK.get(c.level, 99), c.duration_hours)
        )
        courses_payload = []
        for c in matching:
            gap_course_ids.add(c.course_id)
            courses_payload.append(
                {
                    "course_id": c.course_id,
                    "title": c.title,
                    "level": c.level,
                    "duration_hours": c.duration_hours,
                }
            )
        gap_recommendations.append(
            {
                "skill_id": gap["skill_id"],
                "skill_name": gap["skill_name"],
                "courses": courses_payload,
            }
        )

    role_skill_ids: set[int] = set()
    non_gap_role_skill_ids: set[int] = set()
    if learner.target_role is not None:
        role_skill_ids = {rs.skill_id for rs in learner.target_role.required_skills}
        non_gap_role_skill_ids = role_skill_ids - gap_skill_ids

    role_related_candidates = [
        c
        for c in available_courses
        if c.skill_id in non_gap_role_skill_ids and c.course_id not in gap_course_ids
    ]
    role_related_candidates.sort(
        key=lambda c: (-PROFICIENCY_RANK.get(c.level, 0), c.duration_hours)
    )
    role_related = role_related_candidates[:4]
    role_related_ids = {c.course_id for c in role_related}

    other_candidates = [
        c
        for c in available_courses
        if c.course_id not in gap_course_ids
        and c.course_id not in role_related_ids
        and (c.course_type == "elective" or c.skill_id not in role_skill_ids)
    ]
    other_candidates.sort(
        key=lambda c: (0 if c.course_type == "elective" else 1, c.duration_hours, c.course_id)
    )
    other = other_candidates[:6]

    additional_courses: list[dict[str, Any]] = []
    for c in role_related:
        additional_courses.append(
            {
                "course_id": c.course_id,
                "title": c.title,
                "skill_name": c.skill.skill_name,
                "level": c.level,
                "duration_hours": c.duration_hours,
                "course_type": c.course_type,
                "relation": "role_related",
            }
        )
    for c in other:
        additional_courses.append(
            {
                "course_id": c.course_id,
                "title": c.title,
                "skill_name": c.skill.skill_name,
                "level": c.level,
                "duration_hours": c.duration_hours,
                "course_type": c.course_type,
                "relation": "other",
            }
        )

    return {
        "learner_id": learner.learner_id,
        "target_role": learner.target_role.role_name
        if learner.target_role is not None
        else None,
        "gap_recommendations": gap_recommendations,
        "additional_courses": additional_courses[:10],
    }
