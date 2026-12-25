from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Learner, LearnerSkill, Role, RoleSkill

PROFICIENCY_RANK: dict[str, int] = {
    "Beginner": 1,
    "Intermediate": 2,
    "Advanced": 3,
}


def load_learner_with_relations(learner_id: int) -> Learner | None:
    return db.session.scalar(
        select(Learner)
        .where(Learner.learner_id == learner_id)
        .options(
            selectinload(Learner.target_role)
            .selectinload(Role.required_skills)
            .selectinload(RoleSkill.skill),
            selectinload(Learner.skills).selectinload(LearnerSkill.skill),
        )
    )


def compute_gaps(
    learner: Learner, persist_initial: bool = True
) -> list[dict[str, Any]]:
    role = learner.target_role
    if role is None:
        gaps: list[dict[str, Any]] = []
    else:
        skill_map: dict[int, LearnerSkill] = {
            ls.skill_id: ls for ls in learner.skills
        }
        gaps = []
        for req in sorted(role.required_skills, key=lambda item: item.skill_id):
            existing = skill_map.get(req.skill_id)
            if existing is None or (
                PROFICIENCY_RANK.get(existing.proficiency, 0)
                < PROFICIENCY_RANK.get(req.required_proficiency, 0)
            ):
                gaps.append(
                    {
                        "skill_id": req.skill_id,
                        "skill_name": req.skill.skill_name,
                        "current_proficiency": existing.proficiency
                        if existing is not None
                        else None,
                        "required_proficiency": req.required_proficiency,
                    }
                )

    if persist_initial and learner.initial_gap_count is None:
        learner.initial_gap_count = len(gaps)
        db.session.commit()

    return gaps


def get_gaps_response(learner: Learner) -> dict[str, Any]:
    gaps = compute_gaps(learner, persist_initial=True)
    return {
        "learner_id": learner.learner_id,
        "target_role": learner.target_role.role_name
        if learner.target_role is not None
        else None,
        "gaps": gaps,
    }
