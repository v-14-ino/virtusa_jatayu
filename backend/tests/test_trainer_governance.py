def test_qualification_gating_missing_pending_rejected_and_level(
    client, admin_headers, seeded_ids
):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Gated Trainer",
            "email": "gated.trainer@test.local",
            "password": "Password@123",
            "role": "trainer",
            "trainer_profile": {
                "specialization": "Data Trainer",
                "experience_years": 4,
            },
            "requested_qualifications": [
                {
                    "skill_id": seeded_ids["python_skill_id"],
                    "proficiency": "Intermediate",
                },
                {
                    "skill_id": seeded_ids["sql_skill_id"],
                    "proficiency": "Intermediate",
                },
            ],
        },
    )
    assert reg.status_code == 201
    t_id = reg.get_json()["user"]["user_id"]
    t_hdr = {"Authorization": f"Bearer {reg.get_json()['token']}"}

    # Pending skill -> 403
    assert (
        client.post(
            "/api/trainer/courses",
            json={
                "title": "Pending Block",
                "skill_id": seeded_ids["python_skill_id"],
                "level": "Beginner",
                "duration_hours": 4,
                "course_type": "core",
            },
            headers=t_hdr,
        ).status_code
        == 403
    )

    # Missing qualification -> 403
    assert (
        client.post(
            "/api/trainer/courses",
            json={
                "title": "Unqualified Block",
                "skill_id": seeded_ids["ml_skill_id"],
                "level": "Beginner",
                "duration_hours": 4,
                "course_type": "core",
            },
            headers=t_hdr,
        ).status_code
        == 403
    )

    # Admin approves Python and rejects SQL
    assert (
        client.put(
            f"/api/admin/trainers/{t_id}/qualifications/{seeded_ids['python_skill_id']}",
            json={"decision": "approve"},
            headers=admin_headers,
        ).status_code
        == 200
    )
    assert (
        client.put(
            f"/api/admin/trainers/{t_id}/qualifications/{seeded_ids['sql_skill_id']}",
            json={"decision": "reject", "note": "Need SQL cert"},
            headers=admin_headers,
        ).status_code
        == 200
    )

    # Rejected SQL -> 403
    assert (
        client.post(
            "/api/trainer/courses",
            json={
                "title": "Rejected SQL Block",
                "skill_id": seeded_ids["sql_skill_id"],
                "level": "Beginner",
                "duration_hours": 4,
                "course_type": "core",
            },
            headers=t_hdr,
        ).status_code
        == 403
    )

    # Level rank > qualification rank -> 400
    assert (
        client.post(
            "/api/trainer/courses",
            json={
                "title": "Too High Level",
                "skill_id": seeded_ids["python_skill_id"],
                "level": "Advanced",
                "duration_hours": 4,
                "course_type": "core",
            },
            headers=t_hdr,
        ).status_code
        == 400
    )


def test_course_authoring_lifecycle_and_assignments(
    app, client, trainer_headers, admin_headers, seeded_ids
):
    create_resp = client.post(
        "/api/trainer/courses",
        json={
            "title": "Trainer Py Course",
            "skill_id": seeded_ids["python_skill_id"],
            "level": "Intermediate",
            "duration_hours": 6,
            "course_type": "core",
        },
        headers=trainer_headers,
    )
    assert create_resp.status_code == 201
    course = create_resp.get_json()
    cid = course["course_id"]
    assert course["approval_status"] == "pending"
    assert course["is_visible"] is False

    # Edit own pending -> 200
    upd_pending = client.put(
        f"/api/trainer/courses/{cid}",
        json={
            "title": "Trainer Py Course v2",
            "skill_id": seeded_ids["python_skill_id"],
            "level": "Intermediate",
            "duration_hours": 7,
            "course_type": "core",
        },
        headers=trainer_headers,
    )
    assert upd_pending.status_code == 200
    assert upd_pending.get_json()["duration_hours"] == 7

    # Reject then edit -> resets to pending and clears review_note
    rej = client.put(
        f"/api/admin/courses/{cid}/approval",
        json={"decision": "reject", "note": "Add labs"},
        headers=admin_headers,
    )
    assert rej.status_code == 200
    assert rej.get_json()["review_note"] == "Add labs"

    resub = client.put(
        f"/api/trainer/courses/{cid}",
        json={
            "title": "Trainer Py Course v3",
            "skill_id": seeded_ids["python_skill_id"],
            "level": "Intermediate",
            "duration_hours": 8,
            "course_type": "core",
        },
        headers=trainer_headers,
    )
    assert resub.status_code == 200
    assert resub.get_json()["approval_status"] == "pending"
    assert resub.get_json()["review_note"] is None

    # Approve -> editing approved returns 403
    app_resp = client.put(
        f"/api/admin/courses/{cid}/approval",
        json={"decision": "approve"},
        headers=admin_headers,
    )
    assert app_resp.status_code == 200
    assert (
        client.put(
            f"/api/trainer/courses/{cid}",
            json={
                "title": "Illegal Edit",
                "skill_id": seeded_ids["python_skill_id"],
                "level": "Beginner",
                "duration_hours": 3,
                "course_type": "core",
            },
            headers=trainer_headers,
        ).status_code
        == 403
    )

    # Assign approved+visible qualified course -> 201 then 200 idempotent
    alex_id = seeded_ids["alex_learner_id"]
    a1 = client.post(
        "/api/trainer/assignments",
        json={"learner_id": alex_id, "course_id": cid},
        headers=trainer_headers,
    )
    assert a1.status_code == 201
    a2 = client.post(
        "/api/trainer/assignments",
        json={"learner_id": alex_id, "course_id": cid},
        headers=trainer_headers,
    )
    assert a2.status_code == 200

    # Assign unqualified skill course -> 403; assign hidden course -> 400
    from sqlalchemy import select

    from app.extensions import db
    from app.models import Course

    with app.app_context():
        unqual_course = db.session.scalar(
            select(Course).where(
                Course.skill_id == seeded_ids["ml_skill_id"],
                Course.approval_status == "approved",
                Course.is_visible.is_(True),
            )
        )
        unqual_id = unqual_course.course_id
        hidden_course = db.session.get(Course, seeded_ids["power_bi_course_id"])
        hidden_course.is_visible = False
        db.session.commit()

    assert (
        client.post(
            "/api/trainer/assignments",
            json={"learner_id": alex_id, "course_id": unqual_id},
            headers=trainer_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/trainer/assignments",
            json={
                "learner_id": alex_id,
                "course_id": seeded_ids["power_bi_course_id"],
            },
            headers=trainer_headers,
        ).status_code
        == 400
    )
