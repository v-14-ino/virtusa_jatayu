from sqlalchemy import func, select


def _find_primary_course_id(app, skill_name: str) -> int:
    from app.extensions import db
    from app.models import Course, Skill

    with app.app_context():
        skill = db.session.scalar(
            select(Skill).where(func.lower(Skill.skill_name) == skill_name.lower())
        )
        assert skill is not None
        course = db.session.scalar(
            select(Course)
            .where(Course.skill_id == skill.skill_id, Course.course_type == "core")
            .order_by(Course.course_id.asc())
            .limit(1)
        )
        assert course is not None
        return course.course_id


def _enroll_alex(client, alex_headers, alex_id: int, course_id: int) -> None:
    resp = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": course_id},
        headers=alex_headers,
    )
    assert resp.status_code in (200, 201)


def test_quiz_rbac_all_five_cases_and_not_enrolled(
    app,
    client,
    alex_headers,
    trainer_headers,
    admin_headers,
    register_learner,
    seeded_ids,
):
    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = _find_primary_course_id(app, "Statistics")
    other = register_learner("Other Quiz", "other.quiz@test.local")

    # 1. No token -> 401
    assert (
        client.get(f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz").status_code
        == 401
    )
    assert (
        client.post(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
            json={"answers": [1, 1, 1]},
        ).status_code
        == 401
    )
    # 2. Trainer token -> 403
    assert (
        client.get(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz",
            headers=trainer_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
            json={"answers": [1, 1, 1]},
            headers=trainer_headers,
        ).status_code
        == 403
    )
    # 3. Admin token -> 403
    assert (
        client.get(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz",
            headers=admin_headers,
        ).status_code
        == 403
    )
    # 4. Cross-learner -> 403
    assert (
        client.get(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz",
            headers=other["headers"],
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
            json={"answers": [1, 1, 1]},
            headers=other["headers"],
        ).status_code
        == 403
    )
    # 5. Missing learner / missing course -> 404
    assert (
        client.get(
            f"/api/learners/99999/courses/{stats_course_id}/quiz",
            headers=alex_headers,
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/learners/{alex_id}/courses/99999/quiz",
            headers=alex_headers,
        ).status_code
        == 404
    )
    # Not enrolled -> 400
    not_enrolled = client.get(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz",
        headers=alex_headers,
    )
    assert not_enrolled.status_code == 400
    assert "Enroll in the course" in not_enrolled.get_json()["error"]["message"]


def test_get_quiz_available_and_unavailable(app, client, alex_headers, seeded_ids):
    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = _find_primary_course_id(app, "Statistics")
    html_course_id = _find_primary_course_id(app, "HTML")

    _enroll_alex(client, alex_headers, alex_id, stats_course_id)
    _enroll_alex(client, alex_headers, alex_id, html_course_id)

    avail = client.get(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz",
        headers=alex_headers,
    )
    assert avail.status_code == 200
    body = avail.get_json()
    assert body["available"] is True
    assert len(body["questions"]) == 3
    for q in body["questions"]:
        assert "correct_index" not in q
        assert "question_text" in q
        assert len(q["options"]) == 4

    unavail = client.get(
        f"/api/learners/{alex_id}/courses/{html_course_id}/quiz",
        headers=alex_headers,
    )
    assert unavail.status_code == 200
    assert unavail.get_json()["available"] is False


def test_submit_validation_including_bool_rejection(
    app, client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = _find_primary_course_id(app, "Statistics")
    _enroll_alex(client, alex_headers, alex_id, stats_course_id)

    # Boolean answer rejected (StrictInt prevents True -> 1 coercion)
    bool_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [True, 1, 1]},
        headers=alex_headers,
    )
    assert bool_resp.status_code == 400

    # Length mismatch -> 400
    mismatch_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [1, 1]},
        headers=alex_headers,
    )
    assert mismatch_resp.status_code == 400

    # Out-of-range index -> 400
    range_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [1, 9, 1]},
        headers=alex_headers,
    )
    assert range_resp.status_code == 400


def test_submit_pass_fail_mixed_and_audit_privacy(
    app, client, alex_headers, seeded_ids
):
    from app.extensions import db
    from app.models import AuditLog, Enrollment, LearnerSkill

    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = _find_primary_course_id(app, "Statistics")
    _enroll_alex(client, alex_headers, alex_id, stats_course_id)

    with app.app_context():
        audit_before = db.session.scalar(select(func.count(AuditLog.id))) or 0

    # Fail (0/3) leaves enrollment unchanged (Not Started)
    fail_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [0, 0, 0]},
        headers=alex_headers,
    )
    assert fail_resp.status_code == 200
    fail_data = fail_resp.get_json()
    assert fail_data["passed"] is False
    assert fail_data["score"] == 0
    assert fail_data["max_score"] == 3
    assert fail_data["skill_verified"] is False
    assert fail_data["enrollment"] is None

    with app.app_context():
        enr = db.session.scalar(
            select(Enrollment).where(
                Enrollment.learner_id == alex_id,
                Enrollment.course_id == stats_course_id,
            )
        )
        assert enr is not None
        assert enr.status == "Not Started"
        assert enr.assessment_score is None

    # Mixed passing (2/3 = 67% >= 60%)
    mixed_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [1, 1, 0]},
        headers=alex_headers,
    )
    assert mixed_resp.status_code == 200
    mixed_data = mixed_resp.get_json()
    assert mixed_data["passed"] is True
    assert mixed_data["score"] == 2
    assert mixed_data["correct_count"] == 2
    assert mixed_data["skill_verified"] is True
    assert mixed_data["enrollment"]["status"] == "Completed"
    assert mixed_data["enrollment"]["assessment_score"] == 67

    with app.app_context():
        stats_skill = db.session.scalar(
            select(LearnerSkill).where(LearnerSkill.learner_id == alex_id)
        )
        assert stats_skill is not None
        logs = db.session.scalars(
            select(AuditLog).order_by(AuditLog.id.asc())
        ).all()
        assert len(logs) == audit_before + 2
        actions = [log.action for log in logs[-2:]]
        assert "quiz.failed" in actions
        assert "quiz.passed" in actions
        for log in logs[-2:]:
            assert "answers" not in (log.details or "").lower()


def test_non_regression_manual_completed_then_pass_then_fail_and_history(
    app, client, alex_headers, seeded_ids
):
    from app.extensions import db
    from app.models import AssessmentAttempt, AuditLog, Enrollment, LearnerSkill, Skill

    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = _find_primary_course_id(app, "Statistics")
    _enroll_alex(client, alex_headers, alex_id, stats_course_id)

    # a) Manual Completed with score 85
    manual = client.put(
        f"/api/learners/{alex_id}/enrollments/{stats_course_id}",
        json={"status": "Completed", "assessment_score": 85},
        headers=alex_headers,
    )
    assert manual.status_code == 200

    # b) Quiz pass all correct (100% > 85%)
    pass_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [1, 1, 1]},
        headers=alex_headers,
    )
    assert pass_resp.status_code == 200
    pass_data = pass_resp.get_json()
    assert pass_data["passed"] is True
    assert pass_data["enrollment"]["status"] == "Completed"
    assert pass_data["enrollment"]["assessment_score"] == 100

    # Lower passing score (2/3 = 67%) must NOT lower best score 100
    lower_pass = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [1, 1, 0]},
        headers=alex_headers,
    )
    assert lower_pass.status_code == 200
    assert lower_pass.get_json()["enrollment"]["assessment_score"] == 100

    # c) Quiz fail (0/3) must NOT regress enrollment or verified skill
    fail_resp = client.post(
        f"/api/learners/{alex_id}/courses/{stats_course_id}/quiz/submit",
        json={"answers": [0, 0, 0]},
        headers=alex_headers,
    )
    assert fail_resp.status_code == 200
    assert fail_resp.get_json()["passed"] is False
    assert fail_resp.get_json()["enrollment"] is None

    # d) Assert 3 attempts, preserved enrollment & verified skill, audit rows
    with app.app_context():
        attempts = db.session.scalars(
            select(AssessmentAttempt).where(
                AssessmentAttempt.learner_id == alex_id
            )
        ).all()
        assert len(attempts) == 3

        enr = db.session.scalar(
            select(Enrollment).where(
                Enrollment.learner_id == alex_id,
                Enrollment.course_id == stats_course_id,
            )
        )
        assert enr is not None
        assert enr.status == "Completed"
        assert enr.assessment_score == 100

        stats_skill = db.session.scalar(
            select(Skill).where(Skill.skill_name == "Statistics")
        )
        ls = db.session.scalar(
            select(LearnerSkill).where(
                LearnerSkill.learner_id == alex_id,
                LearnerSkill.skill_id == stats_skill.skill_id,
            )
        )
        assert ls is not None
        assert ls.verified is True

        audit_actions = set(
            db.session.scalars(select(AuditLog.action)).all()
        )
        assert "quiz.passed" in audit_actions
        assert "quiz.failed" in audit_actions

    # History ordering, limit bounds, no answers_json
    hist = client.get(
        f"/api/learners/{alex_id}/assessment-attempts?limit=50",
        headers=alex_headers,
    )
    assert hist.status_code == 200
    rows = hist.get_json()
    assert len(rows) == 3
    assert rows[0]["score"] == 0
    assert rows[1]["score"] == 2
    assert rows[2]["score"] == 3
    for row in rows:
        assert "answers_json" not in row

    assert (
        client.get(
            f"/api/learners/{alex_id}/assessment-attempts?limit=0",
            headers=alex_headers,
        ).status_code
        == 400
    )
    assert (
        client.get(
            f"/api/learners/{alex_id}/assessment-attempts?limit=201",
            headers=alex_headers,
        ).status_code
        == 400
    )


def test_double_seed_idempotency_quiz_questions(app):
    from app.extensions import db
    from app.models import AssessmentQuestion
    from seed import seed_if_empty

    with app.app_context():
        count_first = db.session.scalar(
            select(func.count(AssessmentQuestion.id))
        )
        assert count_first == 12
        seed_if_empty()
        count_second = db.session.scalar(
            select(func.count(AssessmentQuestion.id))
        )
        assert count_second == 12
