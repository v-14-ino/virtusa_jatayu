def test_alex_baseline_report_and_pdf(
    app, client, alex_headers, register_learner, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    stats_course_id = seeded_ids["statistics_course_id"]

    # Build the Alex baseline via API (fresh seed has 2 gaps & 0 enrollments).
    gaps_resp = client.get(f"/api/learners/{alex_id}/gaps", headers=alex_headers)
    assert gaps_resp.status_code == 200
    assert len(gaps_resp.get_json()["gaps"]) == 2

    enroll_resp = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": stats_course_id},
        headers=alex_headers,
    )
    assert enroll_resp.status_code == 201

    complete_resp = client.put(
        f"/api/learners/{alex_id}/enrollments/{stats_course_id}",
        json={"status": "Completed", "assessment_score": 85},
        headers=alex_headers,
    )
    assert complete_resp.status_code == 200

    rep_resp = client.get(f"/api/learners/{alex_id}/report", headers=alex_headers)
    assert rep_resp.status_code == 200
    rep = rep_resp.get_json()
    assert len(rep["gaps"]) == 1
    assert rep["gaps"][0]["skill_name"] == "Power BI"
    assert rep["progress_percent"] == 50.0
    assert len(rep["enrollments"]) == 1

    from app.extensions import db
    from app.models import Learner

    with app.app_context():
        assert db.session.get(Learner, alex_id).initial_gap_count == 2

    # PDF report download
    pdf_resp = client.get(
        f"/api/learners/{alex_id}/report/pdf", headers=alex_headers
    )
    assert pdf_resp.status_code == 200
    assert "application/pdf" in pdf_resp.headers.get("Content-Type", "")
    assert pdf_resp.data.startswith(b"%PDF-")

    # Cross-learner forbidden -> 403
    other = register_learner("Other Report", "other.report@test.local")
    assert (
        client.get(
            f"/api/learners/{alex_id}/report/pdf", headers=other["headers"]
        ).status_code
        == 403
    )

    # Null-role learner -> 400
    assert (
        client.get(
            f"/api/learners/{other['learner_id']}/report/pdf",
            headers=other["headers"],
        ).status_code
        == 400
    )
