import json

from sqlalchemy import func, select, text
from werkzeug.security import generate_password_hash

from app import create_app
from app.catalog_data import COURSES, KEYWORD_RULES, ROLES, SEED_LEARNER, SKILLS
from app.extensions import db
from app.models import (
    AssessmentQuestion,
    AuditLog,
    Course,
    KeywordSkillMap,
    Learner,
    LearnerSkill,
    Role,
    RoleAlias,
    RoleSkill,
    Skill,
    TrainerProfile,
    TrainerQualification,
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

DEFAULT_TRAINER_QUALS: list[tuple[str, str, int]] = [
    ("Python", "Advanced", 5),
    ("SQL", "Advanced", 5),
    ("Statistics", "Advanced", 5),
    ("Power BI", "Advanced", 5),
]

SEED_QUIZ_QUESTIONS: dict[str, list[dict[str, object]]] = {
    "Python": [
        {
            "question_text": "What does the len() function return for a list with 3 elements?",
            "options": ["2", "3", "4", "Error"],
            "correct_index": 1,
        },
        {
            "question_text": "Which keyword defines a function in Python?",
            "options": ["func", "def", "function", "lambda"],
            "correct_index": 1,
        },
        {
            "question_text": "Which data type is immutable?",
            "options": ["list", "dict", "tuple", "set"],
            "correct_index": 2,
        },
    ],
    "SQL": [
        {
            "question_text": "Which clause filters rows after aggregation?",
            "options": ["WHERE", "HAVING", "GROUP BY", "ORDER BY"],
            "correct_index": 1,
        },
        {
            "question_text": "Which JOIN returns only matching rows from both tables?",
            "options": ["LEFT JOIN", "RIGHT JOIN", "INNER JOIN", "FULL OUTER JOIN"],
            "correct_index": 2,
        },
        {
            "question_text": "Which aggregate returns the count of non-null values in a column?",
            "options": ["SUM(col)", "COUNT(col)", "AVG(col)", "MAX(col)"],
            "correct_index": 1,
        },
    ],
    "Statistics": [
        {
            "question_text": "Which measure is the middle value of a sorted dataset?",
            "options": ["mean", "median", "mode", "range"],
            "correct_index": 1,
        },
        {
            "question_text": "A p-value below 0.05 typically indicates...",
            "options": [
                "the null hypothesis is true",
                "statistical significance against the null",
                "the data is non-normal",
                "the sample size is small",
            ],
            "correct_index": 1,
        },
        {
            "question_text": "Standard deviation measures...",
            "options": [
                "central tendency",
                "spread around the mean",
                "correlation",
                "skewness",
            ],
            "correct_index": 1,
        },
    ],
    "Power BI": [
        {
            "question_text": "Which Power BI feature is used for data transformation?",
            "options": ["Power Query", "Power Pivot", "DAX Studio", "Report Server"],
            "correct_index": 0,
        },
        {
            "question_text": "DAX stands for...",
            "options": [
                "Data Analysis Expressions",
                "Data Access eXtensions",
                "Dynamic Analytics XML",
                "Dashboard Aggregation eXperience",
            ],
            "correct_index": 0,
        },
        {
            "question_text": "Which visual best shows a trend over time?",
            "options": ["pie chart", "line chart", "scatter plot", "gauge"],
            "correct_index": 1,
        },
    ],
}


def _seed_assessment_questions() -> bool:
    changed = False
    for skill_name, questions in SEED_QUIZ_QUESTIONS.items():
        skill = db.session.scalar(
            select(Skill).where(func.lower(Skill.skill_name) == skill_name.lower())
        )
        if skill is None:
            continue
        primary_course = db.session.scalar(
            select(Course)
            .where(Course.skill_id == skill.skill_id, Course.course_type == "core")
            .order_by(Course.course_id.asc())
            .limit(1)
        )
        if primary_course is None:
            continue
        existing_count = (
            db.session.scalar(
                select(func.count(AssessmentQuestion.id)).where(
                    AssessmentQuestion.course_id == primary_course.course_id
                )
            )
            or 0
        )
        if existing_count > 0:
            continue
        for item in questions:
            db.session.add(
                AssessmentQuestion(
                    course_id=primary_course.course_id,
                    question_text=str(item["question_text"]),
                    options_json=json.dumps(item["options"]),
                    correct_index=int(item["correct_index"]),
                    points=1,
                )
            )
        changed = True
    if changed:
        db.session.commit()
    return changed


def _ensure_postgres_columns() -> None:
    if db.engine.dialect.name != "postgresql":
        return

    statements = [
        (
            "ALTER TABLE learners "
            "ADD COLUMN IF NOT EXISTS user_id INTEGER UNIQUE "
            "REFERENCES users(user_id) ON DELETE SET NULL"
        ),
        (
            "ALTER TABLE users "
            "ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE"
        ),
        "ALTER TABLE courses ADD COLUMN IF NOT EXISTS description TEXT",
        "ALTER TABLE courses ADD COLUMN IF NOT EXISTS review_note VARCHAR(255)",
        (
            "ALTER TABLE courses "
            "ADD COLUMN IF NOT EXISTS created_by_user_id INTEGER "
            "REFERENCES users(user_id) ON DELETE SET NULL"
        ),
        (
            "ALTER TABLE courses "
            "ADD COLUMN IF NOT EXISTS approval_status VARCHAR(20) NOT NULL DEFAULT 'approved'"
        ),
        (
            "ALTER TABLE courses "
            "ADD COLUMN IF NOT EXISTS is_visible BOOLEAN NOT NULL DEFAULT TRUE"
        ),
        (
            "ALTER TABLE courses "
            "ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE"
        ),
        (
            "ALTER TABLE enrollments "
            "ADD COLUMN IF NOT EXISTS assigned_by_user_id INTEGER "
            "REFERENCES users(user_id) ON DELETE SET NULL"
        ),
        (
            "ALTER TABLE enrollments "
            "ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMP WITH TIME ZONE"
        ),
        (
            "ALTER TABLE trainer_qualifications "
            "ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'approved'"
        ),
        (
            "ALTER TABLE trainer_qualifications "
            "ADD COLUMN IF NOT EXISTS review_note VARCHAR(255)"
        ),
    ]
    for stmt in statements:
        db.session.execute(text(stmt))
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
        ("trainer_qualifications", "id"),
        ("learners", "learner_id"),
        ("learner_skills", "id"),
        ("enrollments", "enrollment_id"),
        ("audit_logs", "id"),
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


def _seed_default_trainer_quals(trainer_user: User) -> bool:
    added = False
    for skill_name, proficiency, years in DEFAULT_TRAINER_QUALS:
        skill = db.session.scalar(
            select(Skill).where(Skill.skill_name == skill_name)
        )
        if skill is None:
            continue
        db.session.add(
            TrainerQualification(
                user_id=trainer_user.user_id,
                skill_id=skill.skill_id,
                proficiency=proficiency,
                years_experience=years,
                status="approved",
                review_note=None,
            )
        )
        added = True
    return added


def _seed_users_and_links() -> bool:
    changed = False
    for spec in SEED_USERS:
        existing_user = db.session.scalar(
            select(User).where(User.email == spec["email"])
        )
        created_now = False
        if existing_user is None:
            existing_user = User(
                email=spec["email"],
                password_hash=generate_password_hash(spec["password"]),
                full_name=spec["full_name"],
                role=spec["role"],
                is_active=True,
            )
            db.session.add(existing_user)
            db.session.flush()
            created_now = True
            changed = True

        if spec["email"] == "trainer@smartlms.local":
            existing_profile = db.session.get(TrainerProfile, existing_user.user_id)
            if existing_profile is None:
                db.session.add(
                    TrainerProfile(
                        user_id=existing_user.user_id,
                        specialization="Data Analytics Trainer",
                        experience_years=5,
                    )
                )
                changed = True
            if created_now:
                if _seed_default_trainer_quals(existing_user):
                    changed = True
            else:
                total_quals = (
                    db.session.scalar(select(func.count(TrainerQualification.id)))
                    or 0
                )
                edited_by_admin = (
                    db.session.scalar(
                        select(func.count(AuditLog.id)).where(
                            AuditLog.action == "trainer.update",
                            AuditLog.entity_id == existing_user.user_id,
                        )
                    )
                    or 0
                )
                if total_quals == 0 and edited_by_admin == 0:
                    if _seed_default_trainer_quals(existing_user):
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
    _ensure_postgres_columns()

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
                    approval_status="approved",
                    is_visible=True,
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
    seeded_quizzes = _seed_assessment_questions()
    return seeded_catalog or seeded_users or seeded_quizzes


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        db.create_all()
        seed_if_empty()
