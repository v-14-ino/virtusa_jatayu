from sqlalchemy import func, select, text
from werkzeug.security import generate_password_hash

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
    User,
)
from app.services.role_resolver import normalize_text

SEED_USERS: list[dict[str, str]] = [
    {
        "email": "admin@smartlms.local",
        "password": "Admin@123",
        "full_name": "Platform Admin",
        "role": "admin",
    },
    {
        "email": "trainer@smartlms.local",
        "password": "Trainer@123",
        "full_name": "Lead Trainer",
        "role": "trainer",
    },
    {
        "email": "alex@example.com",
        "password": "Learner@123",
        "full_name": "Alex",
        "role": "learner",
    },
]


def _ensure_learner_user_id_column() -> None:
    if db.engine.dialect.name != "postgresql":
        return
    db.session.execute(
        text(
            "ALTER TABLE learners "
            "ADD COLUMN IF NOT EXISTS user_id INTEGER UNIQUE "
            "REFERENCES users(user_id) ON DELETE SET NULL"
        )
    )
    db.session.commit()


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
        ("users", "user_id"),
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


def _seed_users_and_links() -> bool:
    changed = False
    for spec in SEED_USERS:
        existing_user = db.session.scalar(
            select(User).where(User.email == spec["email"])
        )
        if existing_user is None:
            existing_user = User(
                email=spec["email"],
                password_hash=generate_password_hash(spec["password"]),
                full_name=spec["full_name"],
                role=spec["role"],
            )
            db.session.add(existing_user)
            db.session.flush()
            changed = True

        if spec["email"] == SEED_LEARNER["email"]:
            alex_learner = db.session.scalar(
                select(Learner).where(Learner.email == SEED_LEARNER["email"])
            )
            if alex_learner is not None and alex_learner.user_id is None:
                alex_learner.user_id = existing_user.user_id
                changed = True

    if changed:
        _sync_postgres_sequences()
        db.session.commit()
    return changed


def seed_if_empty() -> bool:
    _ensure_learner_user_id_column()

    seeded_catalog = False
    existing_roles = db.session.scalar(select(func.count(Role.role_id))) or 0
    if existing_roles == 0:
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
        seeded_catalog = True

    seeded_users = _seed_users_and_links()
    return seeded_catalog or seeded_users


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        db.create_all()
        seed_if_empty()
