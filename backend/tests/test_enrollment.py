def test_enroll_idempotent_and_complete_verifies_without_downgrade(
    client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = seeded_ids["statistics_course_id"]

    # Upgrade Python to Advanced first to verify no downgrade later.
    client.put(
        f"/api/learners/{alex_id}/skills",
        json={
            "skills": [
                {"skill_id": seeded_ids["python_skill_id"], "proficiency": "Advanced"},
                {"skill_id": seeded_ids["sql_skill_id"], "proficiency": "Intermediate"},
            ]
        },
        headers=alex_headers,
    )

    first = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": stats_course_id},
        headers=alex_headers,
    )
    assert first.status_code == 201

    second = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": stats_course_id},
        headers=alex_headers,
    )
    assert second.status_code == 200
    assert second.get_json()["enrollment_id"] == first.get_json()["enrollment_id"]

    done = client.put(
        f"/api/learners/{alex_id}/enrollments/{stats_course_id}",
        json={"status": "Completed", "assessment_score": 85},
        headers=alex_headers,
    )
    assert done.status_code == 200

    learner = client.get(f"/api/learners/{alex_id}", headers=alex_headers).get_json()
    stats_skill = next(
        s for s in learner["current_skills"] if s["skill_name"] == "Statistics"
    )
    assert stats_skill["verified"] is True
    assert stats_skill["proficiency"] == "Intermediate"

    # Completing a Beginner Python course must NOT downgrade Advanced Python.
    from sqlalchemy import select

    from app.extensions import db
    from app.models import Course

    with client.application.app_context():
        beg_py = db.session.scalar(
            select(Course).where(
                Course.skill_id == seeded_ids["python_skill_id"],
                Course.level == "Beginner",
                Course.approval_status == "approved",
                Course.is_visible.is_(True),
            )
        )
        if beg_py is not None:
            beg_py_id = beg_py.course_id
        else:
            beg_py_id = None

    if beg_py_id is not None:
        client.post(
            f"/api/learners/{alex_id}/enrollments",
            json={"course_id": beg_py_id},
            headers=alex_headers,
        )
        client.put(
            f"/api/learners/{alex_id}/enrollments/{beg_py_id}",
            json={"status": "Completed", "assessment_score": 90},
            headers=alex_headers,
        )
        after = client.get(f"/api/learners/{alex_id}", headers=alex_headers).get_json()
        py_skill = next(
            s for s in after["current_skills"] if s["skill_name"] == "Python"
        )
        assert py_skill["proficiency"] == "Advanced"
        assert py_skill["verified"] is True


def test_hidden_and_unapproved_courses_rejected(
    app, client, alex_headers, seeded_ids
):
    from app.extensions import db
    from app.models import Course

    alex_id = seeded_ids["alex_learner_id"]
    pbi_course_id = seeded_ids["power_bi_course_id"]

    with app.app_context():
        course = db.session.get(Course, pbi_course_id)
        course.is_visible = False
        pending_course = Course(
            title="Pending Unapproved Course",
            skill_id=seeded_ids["python_skill_id"],
            level="Beginner",
            duration_hours=4,
            pass_threshold=60,
            course_type="core",
            approval_status="pending",
            is_visible=False,
        )
        db.session.add(pending_course)
        db.session.commit()
        pending_id = pending_course.course_id

    hidden_resp = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": pbi_course_id},
        headers=alex_headers,
    )
    assert hidden_resp.status_code == 400

    unapproved_resp = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": pending_id},
        headers=alex_headers,
    )
    assert unapproved_resp.status_code == 400


def test_enrollment_cross_learner_forbidden(
    client, register_learner, seeded_ids
):
    other = register_learner("Cross User", "cross@test.local")
    resp = client.post(
        f"/api/learners/{seeded_ids['alex_learner_id']}/enrollments",
        json={"course_id": seeded_ids["statistics_course_id"]},
        headers=other["headers"],
    )
    assert resp.status_code == 403
