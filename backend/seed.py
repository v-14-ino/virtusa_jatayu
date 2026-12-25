from sqlalchemy import func, select, text

from app import create_app
from app.catalog_data import COURSES, KEYWORD_RULES, ROLES, SEED_LEARNER, SKILLS
from app.extensions import db
from app.models import (
    Course,
    KeywordSkillMap,
    Learner,
    LearnerSkill,
    Role,
    RoleAlias,
    RoleSkill,
    Skill,
)
from app.services.role_resolver import normalize_text


def _sync_postgres_sequences() -> None:
    if db.engine.dialect.name != "postgresql":
        return

    targets = [
        ("skills", "skill_id"),
        ("roles", "role_id"),
        ("role_aliases", "alias_id"),
        ("role_skills", "id"),
        ("keyword_skill_map", "id"),
        ("courses", "course_id"),
        ("learners", "learner_id"),
        ("learner_skills", "id"),
        ("enrollments", "enrollment_id"),
    ]
    for table_name, pk_col in targets:
        db.session.execute(
            text(
                f"SELECT setval("
                f"pg_get_serial_sequence('{table_name}', '{pk_col}'), "
                f"COALESCE((SELECT MAX({pk_col}) FROM {table_name}), 1), "
                f"(SELECT COUNT(*) > 0 FROM {table_name})"
                f")"
            )
        )


def seed_if_empty() -> bool:
    existing_roles = db.session.scalar(select(func.count(Role.role_id))) or 0
    if existing_roles > 0:
        return False

    skill_id_by_name: dict[str, int] = {}
    for item in SKILLS:
        db.session.add(
            Skill(
                skill_id=item["skill_id"],
                skill_name=item["skill_name"],
                category=item["category"],
            )
        )
        skill_id_by_name[item["skill_name"].lower()] = item["skill_id"]
    db.session.flush()

    seen_aliases: set[str] = set()
    for role_item in ROLES:
        normalized_name = normalize_text(role_item["role_name"])
        db.session.add(
            Role(
                role_id=role_item["role_id"],
                role_name=role_item["role_name"],
                category=role_item["category"],
                is_custom=False,
                normalized_name=normalized_name,
                source_text=role_item["role_name"],
            )
        )
        db.session.flush()

        for raw_alias in role_item["aliases"]:
            alias_norm = normalize_text(raw_alias)
            if not alias_norm or alias_norm in seen_aliases:
                continue
            seen_aliases.add(alias_norm)
            db.session.add(
                RoleAlias(
                    alias_normalized=alias_norm,
                    role_id=role_item["role_id"],
                )
            )

        for rs in role_item["required_skills"]:
            db.session.add(
                RoleSkill(
                    role_id=role_item["role_id"],
                    skill_id=rs["skill_id"],
                    required_proficiency=rs["required_proficiency"],
                )
            )

    for rule in KEYWORD_RULES:
        keyword_norm = normalize_text(rule["keyword"])
        for skill_name in rule["skills"]:
            skill_id = skill_id_by_name[skill_name.lower()]
            db.session.add(KeywordSkillMap(keyword=keyword_norm, skill_id=skill_id))

    for course_item in COURSES:
        db.session.add(
            Course(
                course_id=course_item["course_id"],
                title=course_item["title"],
                skill_id=course_item["skill_id"],
                level=course_item["level"],
                duration_hours=course_item["duration_hours"],
                pass_threshold=course_item["pass_threshold"],
                course_type=course_item["course_type"],
                category=course_item["category"],
            )
        )

    db.session.add(
        Learner(
            learner_id=SEED_LEARNER["learner_id"],
            name=SEED_LEARNER["name"],
            email=SEED_LEARNER["email"],
            target_role_id=SEED_LEARNER["target_role_id"],
        )
    )
    db.session.flush()

    for ls in SEED_LEARNER["skills"]:
        db.session.add(
            LearnerSkill(
                learner_id=SEED_LEARNER["learner_id"],
                skill_id=ls["skill_id"],
                proficiency=ls["proficiency"],
                verified=ls["verified"],
            )
        )

    db.session.flush()
    _sync_postgres_sequences()
    db.session.commit()
    return True


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        db.create_all()
        seed_if_empty()
