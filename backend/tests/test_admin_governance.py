def test_overview_rbac(client, admin_headers, trainer_headers, alex_headers):
    ok = client.get("/api/admin/overview", headers=admin_headers)
    assert ok.status_code == 200
    assert ok.get_json()["courses_approved"] == 126
    assert client.get("/api/admin/overview", headers=trainer_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=alex_headers).status_code == 403


def test_trainer_and_learner_admin_crud_and_audit(
    client, admin_headers, trainer_headers, alex_headers, seeded_ids
):
    before_audit = len(
        client.get("/api/admin/audit?limit=100", headers=admin_headers).get_json()
    )

    tr = client.post(
        "/api/admin/trainers",
        json={
            "full_name": "Admin Created Trainer",
            "email": "ac.trainer@test.local",
            "password": "Password@123",
            "specialization": "Cloud Trainer",
            "experience_years": 8,
            "qualifications": [
                {
                    "skill_id": seeded_ids["python_skill_id"],
                    "proficiency": "Advanced",
                    "years_experience": 8,
                }
            ],
        },
        headers=admin_headers,
    )
    assert tr.status_code == 201
    assert "password_hash" not in tr.get_data(as_text=True)
    tr_id = tr.get_json()["user_id"]
    assert tr.get_json()["specialization"] == "Cloud Trainer"
    assert tr.get_json()["experience_years"] == 8

    # Non-admin cannot decide qualification -> 403
    assert (
        client.put(
            f"/api/admin/trainers/{tr_id}/qualifications/{seeded_ids['python_skill_id']}",
            json={"decision": "reject", "note": "no"},
            headers=trainer_headers,
        ).status_code
        == 403
    )
    assert (
        client.put(
            f"/api/admin/trainers/{tr_id}/qualifications/{seeded_ids['python_skill_id']}",
            json={"decision": "reject", "note": "no"},
            headers=alex_headers,
        ).status_code
        == 403
    )

    upd_tr = client.put(
        f"/api/admin/trainers/{tr_id}",
        json={"specialization": "Principal Cloud Trainer", "experience_years": 10},
        headers=admin_headers,
    )
    assert upd_tr.status_code == 200
    assert upd_tr.get_json()["specialization"] == "Principal Cloud Trainer"

    lr = client.post(
        "/api/admin/learners",
        json={
            "full_name": "Admin Learner",
            "email": "admin.learner@test.local",
            "password": "Password@123",
            "target_role_id": seeded_ids["data_analyst_role_id"],
        },
        headers=admin_headers,
    )
    assert lr.status_code == 201
    assert "password_hash" not in lr.get_data(as_text=True)
    lid = lr.get_json()["learner_id"]

    upd_lr = client.put(
        f"/api/admin/learners/{lid}",
        json={"target_role_id": seeded_ids["ml_engineer_role_id"]},
        headers=admin_headers,
    )
    assert upd_lr.status_code == 200
    assert upd_lr.get_json()["target_role"] == "ML Engineer"

    after_audit = len(
        client.get("/api/admin/audit?limit=100", headers=admin_headers).get_json()
    )
    assert after_audit > before_audit

    # Audit limit bounds must return 400 (no silent clamp)
    assert client.get("/api/admin/audit?limit=0", headers=admin_headers).status_code == 400
    assert client.get("/api/admin/audit?limit=501", headers=admin_headers).status_code == 400


def test_course_approval_state_machine(
    client, trainer_headers, admin_headers, seeded_ids
):
    created = client.post(
        "/api/trainer/courses",
        json={
            "title": "State Machine Course",
            "skill_id": seeded_ids["python_skill_id"],
            "level": "Beginner",
            "duration_hours": 4,
            "course_type": "core",
        },
        headers=trainer_headers,
    )
    assert created.status_code == 201
    cid = created.get_json()["course_id"]

    # Cannot toggle visibility while pending
    assert (
        client.put(
            f"/api/admin/courses/{cid}/visibility",
            json={"is_visible": True},
            headers=admin_headers,
        ).status_code
        == 400
    )

    # Reject pending -> 200; reject already-rejected -> 400
    assert (
        client.put(
            f"/api/admin/courses/{cid}/approval",
            json={"decision": "reject", "note": "Incomplete"},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/admin/courses/{cid}/approval",
            json={"decision": "reject", "note": "Again"},
            headers=admin_headers,
        ).status_code
        == 400
    )

    # Approve rejected -> 200; reject approved -> 400; approve approved -> 400
    assert (
        client.put(
            f"/api/admin/courses/{cid}/approval",
            json={"decision": "approve"},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/admin/courses/{cid}/approval",
            json={"decision": "reject"},
            headers=admin_headers,
        ).status_code
        == 400
    )
    assert (
        client.put(
            f"/api/admin/courses/{cid}/approval",
            json={"decision": "approve"},
            headers=admin_headers,
        ).status_code
        == 400
    )

    # Visibility toggle works once approved
    assert (
        client.put(
            f"/api/admin/courses/{cid}/visibility",
            json={"is_visible": False},
            headers=admin_headers,
        ).status_code
        == 200
    )
