def test_get_me_and_learner_by_id(client, alex_headers, seeded_ids):
    alex_id = seeded_ids["alex_learner_id"]

    me = client.get("/api/learners/me", headers=alex_headers)
    assert me.status_code == 200
    assert me.get_json()["learner_id"] == alex_id
    assert me.get_json()["target_role"] == "Data Analyst"

    by_id = client.get(f"/api/learners/{alex_id}", headers=alex_headers)
    assert by_id.status_code == 200
    assert len(by_id.get_json()["current_skills"]) == 2


def test_put_skills_replaces_set_and_blocks_cross_learner(
    client, alex_headers, register_learner, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    other = register_learner("Other Learner", "other@test.local")

    forbidden = client.put(
        f"/api/learners/{alex_id}/skills",
        json={
            "skills": [
                {"skill_id": seeded_ids["python_skill_id"], "proficiency": "Advanced"}
            ]
        },
        headers=other["headers"],
    )
    assert forbidden.status_code == 403

    updated = client.put(
        f"/api/learners/{alex_id}/skills",
        json={
            "skills": [
                {"skill_id": seeded_ids["python_skill_id"], "proficiency": "Advanced"}
            ]
        },
        headers=alex_headers,
    )
    assert updated.status_code == 200
    skills = updated.get_json()["current_skills"]
    assert len(skills) == 1
    assert skills[0]["skill_name"] == "Python"
    assert skills[0]["proficiency"] == "Advanced"


def test_put_target_role_resets_initial_gap_count(
    app, client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]

    # First GET /gaps populates initial_gap_count = 2 on fresh-seeded Alex.
    gaps = client.get(f"/api/learners/{alex_id}/gaps", headers=alex_headers)
    assert gaps.status_code == 200
    assert len(gaps.get_json()["gaps"]) == 2

    from app.extensions import db
    from app.models import Learner

    with app.app_context():
        assert db.session.get(Learner, alex_id).initial_gap_count == 2

    switched = client.put(
        f"/api/learners/{alex_id}/target-role",
        json={"target_role_id": seeded_ids["ml_engineer_role_id"]},
        headers=alex_headers,
    )
    assert switched.status_code == 200
    assert switched.get_json()["target_role"] == "ML Engineer"

    with app.app_context():
        assert db.session.get(Learner, alex_id).initial_gap_count is None
