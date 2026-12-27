def test_ml_engineer_topological_ordering(client, register_learner, seeded_ids):
    learner = register_learner("ML Fresh", "ml.fresh@test.local")
    lid = learner["learner_id"]
    hdr = learner["headers"]

    set_role = client.put(
        f"/api/learners/{lid}/target-role",
        json={"target_role_id": seeded_ids["ml_engineer_role_id"]},
        headers=hdr,
    )
    assert set_role.status_code == 200

    resp = client.get(f"/api/learners/{lid}/roadmap", headers=hdr)
    assert resp.status_code == 200
    data = resp.get_json()
    steps = data["steps"]
    order = {s["skill_name"]: idx for idx, s in enumerate(steps)}
    assert order["Python"] < order["Machine Learning"]
    assert order["Statistics"] < order["Machine Learning"]

    py_step = next(s for s in steps if s["skill_name"] == "Python")
    stats_step = next(s for s in steps if s["skill_name"] == "Statistics")
    assert "Machine Learning" in py_step["prerequisite_for"]
    assert "Machine Learning" in stats_step["prerequisite_for"]


def test_zero_gap_roadmap_returns_empty_steps(client, alex_headers, seeded_ids):
    alex_id = seeded_ids["alex_learner_id"]
    put_skills = client.put(
        f"/api/learners/{alex_id}/skills",
        json={
            "skills": [
                {"skill_id": seeded_ids["python_skill_id"], "proficiency": "Advanced"},
                {"skill_id": seeded_ids["sql_skill_id"], "proficiency": "Advanced"},
                {"skill_id": seeded_ids["statistics_skill_id"], "proficiency": "Advanced"},
                {"skill_id": seeded_ids["power_bi_skill_id"], "proficiency": "Advanced"},
            ]
        },
        headers=alex_headers,
    )
    assert put_skills.status_code == 200

    resp = client.get(f"/api/learners/{alex_id}/roadmap", headers=alex_headers)
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["steps"] == []
    assert body["total_hours"] == 0
    assert body["estimated_weeks"] == 0
    assert len(body["skipped_completed_skills"]) == 4


def test_null_role_roadmap_returns_400(client, register_learner):
    learner = register_learner("No Role", "norole@test.local")
    resp = client.get(
        f"/api/learners/{learner['learner_id']}/roadmap",
        headers=learner["headers"],
    )
    assert resp.status_code == 400


def test_hidden_gap_courses_populate_unavailable_gap_skills(
    app, client, alex_headers, seeded_ids
):
    from sqlalchemy import update

    from app.extensions import db
    from app.models import Course

    with app.app_context():
        db.session.execute(
            update(Course)
            .where(Course.skill_id == seeded_ids["power_bi_skill_id"])
            .values(is_visible=False)
        )
        db.session.commit()

    resp = client.get(
        f"/api/learners/{seeded_ids['alex_learner_id']}/roadmap",
        headers=alex_headers,
    )
    assert resp.status_code == 200
    body = resp.get_json()
    assert "Power BI" in body["unavailable_gap_skills"]
    assert all(s["skill_name"] != "Power BI" for s in body["steps"])


def test_proficiency_rank_rule_beginner_below_intermediate(
    client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    client.put(
        f"/api/learners/{alex_id}/skills",
        json={
            "skills": [
                {"skill_id": seeded_ids["python_skill_id"], "proficiency": "Beginner"},
                {"skill_id": seeded_ids["sql_skill_id"], "proficiency": "Intermediate"},
                {"skill_id": seeded_ids["statistics_skill_id"], "proficiency": "Intermediate"},
                {"skill_id": seeded_ids["power_bi_skill_id"], "proficiency": "Beginner"},
            ]
        },
        headers=alex_headers,
    )
    gaps = client.get(f"/api/learners/{alex_id}/gaps", headers=alex_headers)
    assert gaps.status_code == 200
    gap_list = gaps.get_json()["gaps"]
    assert len(gap_list) == 1
    assert gap_list[0]["skill_name"] == "Python"
    assert gap_list[0]["current_proficiency"] == "Beginner"
    assert gap_list[0]["required_proficiency"] == "Intermediate"
