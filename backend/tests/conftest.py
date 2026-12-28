import os

os.environ["DATABASE_URL"] = "sqlite:///:memory:"
os.environ["LLM_PROVIDER"] = "none"
os.environ.pop("OPENAI_API_KEY", None)
os.environ.pop("GEMINI_API_KEY", None)
os.environ.pop("LLM_API_KEY", None)
os.environ.pop("OLLAMA_BASE_URL", None)

from typing import Any, Callable

import pytest


@pytest.fixture()
def app():
    from app import create_app
    from app.extensions import db
    from seed import seed_if_empty

    application = create_app()
    application.config["TESTING"] = True

    with application.app_context():
        db.create_all()
        seed_if_empty()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture()
def client(app):
    return app.test_client()


@pytest.fixture()
def auth_header() -> Callable[[str], dict[str, str]]:
    def _header(token: str) -> dict[str, str]:
        return {"Authorization": f"Bearer {token}"}

    return _header


@pytest.fixture()
def login_as(client, auth_header) -> Callable[[str, str], dict[str, str]]:
    def _login(email: str, password: str) -> dict[str, str]:
        resp = client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
        )
        assert resp.status_code == 200, resp.get_data(as_text=True)
        return auth_header(resp.get_json()["token"])

    return _login


@pytest.fixture()
def admin_headers(login_as) -> dict[str, str]:
    return login_as("admin@smartlms.local", "Admin@123")


@pytest.fixture()
def trainer_headers(login_as) -> dict[str, str]:
    return login_as("trainer@smartlms.local", "Trainer@123")


@pytest.fixture()
def alex_headers(login_as) -> dict[str, str]:
    return login_as("alex@example.com", "Learner@123")


@pytest.fixture()
def register_learner(client, auth_header) -> Callable[[str, str, str], dict[str, Any]]:
    def _register(
        full_name: str, email: str, password: str = "Password@123"
    ) -> dict[str, Any]:
        resp = client.post(
            "/api/auth/register",
            json={
                "full_name": full_name,
                "email": email,
                "password": password,
                "role": "learner",
            },
        )
        assert resp.status_code == 201, resp.get_data(as_text=True)
        data = resp.get_json()
        return {
            **data,
            "headers": auth_header(data["token"]),
        }

    return _register


@pytest.fixture()
def seeded_ids(app) -> dict[str, int]:
    from sqlalchemy import select

    from app.extensions import db
    from app.models import Course, Learner, Role, Skill

    with app.app_context():
        da = db.session.scalar(select(Role).where(Role.role_name == "Data Analyst"))
        ml = db.session.scalar(select(Role).where(Role.role_name == "ML Engineer"))
        alex = db.session.scalar(select(Learner).where(Learner.email == "alex@example.com"))
        py_skill = db.session.scalar(select(Skill).where(Skill.skill_name == "Python"))
        sql_skill = db.session.scalar(select(Skill).where(Skill.skill_name == "SQL"))
        stats_skill = db.session.scalar(select(Skill).where(Skill.skill_name == "Statistics"))
        pbi_skill = db.session.scalar(select(Skill).where(Skill.skill_name == "Power BI"))
        ml_skill = db.session.scalar(select(Skill).where(Skill.skill_name == "Machine Learning"))
        stats_course = db.session.scalar(
            select(Course).where(Course.title == "Statistics for Data Analysis")
        )
        pbi_course = db.session.scalar(
            select(Course).where(Course.title == "Power BI Fundamentals")
        )
        assert all(
            x is not None
            for x in [
                da,
                ml,
                alex,
                py_skill,
                sql_skill,
                stats_skill,
                pbi_skill,
                ml_skill,
                stats_course,
                pbi_course,
            ]
        )
        return {
            "data_analyst_role_id": da.role_id,
            "ml_engineer_role_id": ml.role_id,
            "alex_learner_id": alex.learner_id,
            "python_skill_id": py_skill.skill_id,
            "sql_skill_id": sql_skill.skill_id,
            "statistics_skill_id": stats_skill.skill_id,
            "power_bi_skill_id": pbi_skill.skill_id,
            "ml_skill_id": ml_skill.skill_id,
            "statistics_course_id": stats_course.course_id,
            "power_bi_course_id": pbi_course.course_id,
        }
