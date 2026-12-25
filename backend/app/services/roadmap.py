import heapq
import math
from typing import Any

from sqlalchemy import select

from app.extensions import db
from app.models import Course, Enrollment, Learner
from app.services.gap_analyzer import (
    PROFICIENCY_RANK,
    compute_gaps,
    load_learner_with_relations,
)

PREREQ_MAP: dict[str, list[str]] = {
    "Machine Learning": ["Python", "Statistics"],
    "Deep Learning": ["Machine Learning", "Python"],
    "TensorFlow": ["Python", "Machine Learning"],
    "React": ["JavaScript"],
    "JavaScript": ["HTML", "CSS"],
    "Kubernetes": ["Docker"],
    "Django": ["Python"],
    "Flask": ["Python"],
    "Data Visualization": ["Statistics"],
    "Power BI": ["Statistics"],
}


def _select_primary_course(
    courses_for_skill: list[Course], required_proficiency: str
) -> Course | None:
    if not courses_for_skill:
        return None
    core_courses = [c for c in courses_for_skill if c.course_type == "core"]
    pool = core_courses if core_courses else courses_for_skill

    exact_matches = [c for c in pool if c.level == required_proficiency]
    if exact_matches:
        exact_matches.sort(key=lambda c: (c.duration_hours, c.course_id))
        return exact_matches[0]

    pool.sort(
        key=lambda c: (
            PROFICIENCY_RANK.get(c.level, 99),
            c.duration_hours,
            c.course_id,
        )
    )
    return pool[0]


def _topological_sort_gaps(
    gaps: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, list[str]]]:
    gap_by_name: dict[str, dict[str, Any]] = {g["skill_name"]: g for g in gaps}
    gap_names = set(gap_by_name.keys())

    in_degree: dict[str, int] = {name: 0 for name in gap_names}
    dependents: dict[str, list[str]] = {name: [] for name in gap_names}

    for skill_name in gap_names:
        prereqs = PREREQ_MAP.get(skill_name, [])
        for prereq in prereqs:
            if prereq in gap_names and prereq != skill_name:
                dependents[prereq].append(skill_name)
                in_degree[skill_name] += 1

    for name in dependents:
        dependents[name].sort()

    heap: list[str] = [name for name, deg in in_degree.items() if deg == 0]
    heapq.heapify(heap)

    ordered_names: list[str] = []
    while heap:
        current = heapq.heappop(heap)
        ordered_names.append(current)
        for dep in dependents[current]:
            in_degree[dep] -= 1
            if in_degree[dep] == 0:
                heapq.heappush(heap, dep)

    if len(ordered_names) < len(gap_names):
        remaining = sorted(gap_names - set(ordered_names))
        ordered_names.extend(remaining)

    return [gap_by_name[name] for name in ordered_names], dependents


def get_roadmap(learner_id: int) -> tuple[dict[str, Any] | None, str | None, int]:
    learner: Learner | None = load_learner_with_relations(learner_id)
    if learner is None:
        return None, f"Learner {learner_id} not found.", 404

    role = learner.target_role
    if learner.target_role_id is None or role is None:
        return None, "Learner has no target role.", 400

    gaps = compute_gaps(learner, persist_initial=True)
    gap_skill_ids = {g["skill_id"] for g in gaps}

    skipped_completed_skills = sorted(
        rs.skill.skill_name
        for rs in role.required_skills
        if rs.skill_id not in gap_skill_ids
    )

    if not gaps:
        return (
            {
                "learner_id": learner.learner_id,
                "target_role": role.role_name,
                "total_hours": 0,
                "estimated_weeks": 0,
                "steps": [],
                "skipped_completed_skills": skipped_completed_skills,
                "unavailable_gap_skills": [],
            },
            None,
            200,
        )

    ordered_gaps, dependents = _topological_sort_gaps(gaps)

    all_courses = db.session.scalars(
        select(Course).where(
            Course.skill_id.in_(list(gap_skill_ids)),
            Course.approval_status == "approved",
            Course.is_visible.is_(True),
        )
    ).all()
    courses_by_skill: dict[int, list[Course]] = {}
    for course in all_courses:
        courses_by_skill.setdefault(course.skill_id, []).append(course)

    enrollments = db.session.scalars(
        select(Enrollment).where(Enrollment.learner_id == learner.learner_id)
    ).all()
    enrollment_by_course: dict[int, Enrollment] = {
        e.course_id: e for e in enrollments
    }

    steps: list[dict[str, Any]] = []
    unavailable_gap_skills: list[str] = []
    total_hours = 0

    for gap in ordered_gaps:
        course = _select_primary_course(
            courses_by_skill.get(gap["skill_id"], []),
            gap["required_proficiency"],
        )
        if course is None:
            unavailable_gap_skills.append(gap["skill_name"])
            continue

        enrollment = enrollment_by_course.get(course.course_id)
        status = enrollment.status if enrollment is not None else "Not Started"
        total_hours += course.duration_hours

        if gap["current_proficiency"]:
            reason = (
                f"Upgrade from {gap['current_proficiency']} to "
                f"{gap['required_proficiency']} proficiency"
            )
        else:
            reason = f"Required {gap['required_proficiency']} proficiency (gap)"

        steps.append(
            {
                "step": len(steps) + 1,
                "skill_id": gap["skill_id"],
                "skill_name": gap["skill_name"],
                "course_id": course.course_id,
                "title": course.title,
                "level": course.level,
                "duration_hours": course.duration_hours,
                "status": status,
                "reason": reason,
                "prerequisite_for": dependents.get(gap["skill_name"], []),
            }
        )

    estimated_weeks = math.ceil(total_hours / 5) if total_hours > 0 else 0

    return (
        {
            "learner_id": learner.learner_id,
            "target_role": role.role_name,
            "total_hours": total_hours,
            "estimated_weeks": estimated_weeks,
            "steps": steps,
            "skipped_completed_skills": skipped_completed_skills,
            "unavailable_gap_skills": unavailable_gap_skills,
        },
        None,
        200,
    )
