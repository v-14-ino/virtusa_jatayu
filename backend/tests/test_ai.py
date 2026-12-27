# NOTE: These tests run against fresh-seeded Alex (Python + SQL Intermediate,
# 2 open gaps: Statistics and Power BI, 0 enrollments).


def test_resume_analyze_json_and_empty_extraction(
    client, alex_headers, trainer_headers, register_learner, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]
    other = register_learner("Other AI", "other.ai@test.local")

    sample = (
        "SENTINEL_HEADER_ALPHA\n"
        + ("Work history summary paragraph with general responsibilities. " * 3)
        + "\nSenior Data Analyst with 4 years Python, SQL (PostgreSQL), Statistics, "
        "and Power BI (3 years) building dashboards.\n"
        + ("Additional education and volunteer experience section details. " * 3)
        + "\nSENTINEL_FOOTER_OMEGA"
    )
    resp = client.post(
        "/api/ai/resume/analyze",
        json={"learner_id": alex_id, "text": sample, "filename": "alex.txt"},
        headers=alex_headers,
    )
    assert resp.status_code == 200
    raw = resp.get_data(as_text=True)
    assert "SENTINEL_HEADER_ALPHA" not in raw
    assert "SENTINEL_FOOTER_OMEGA" not in raw
    assert "password_hash" not in raw
    body = resp.get_json()
    skill_names = [s["skill_name"] for s in body["extracted_skills"]]
    for expected in ["Python", "SQL", "Statistics", "Power BI"]:
        assert expected in skill_names
    assert body["match_score"] > 0
    assert len(body["suggestions"]) >= 1

    # Empty extraction -> match_score == 0, best_fit_roles is a list
    empty = client.post(
        "/api/ai/resume/analyze",
        json={
            "learner_id": alex_id,
            "text": "Lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt.",
        },
        headers=alex_headers,
    )
    assert empty.status_code == 200
    eb = empty.get_json()
    assert eb["match_score"] == 0
    assert isinstance(eb["best_fit_roles"], list)

    # RBAC checks
    assert (
        client.post(
            "/api/ai/resume/analyze", json={"learner_id": alex_id, "text": sample}
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/ai/resume/analyze",
            json={"learner_id": alex_id, "text": sample},
            headers=trainer_headers,
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/ai/resume/analyze",
            json={"learner_id": alex_id, "text": sample},
            headers=other["headers"],
        ).status_code
        == 403
    )


def test_resume_multipart_txt_upload_and_latest(
    tmp_path, client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]

    # Before any analysis -> {"analysis": null}
    initial_latest = client.get(
        f"/api/ai/resume/latest?learner_id={alex_id}", headers=alex_headers
    )
    assert initial_latest.status_code == 200
    assert initial_latest.get_json()["analysis"] is None

    resume_file = tmp_path / "sample.txt"
    resume_file.write_text(
        "Experienced analyst with Python (3 years), SQL, Statistics, and Power BI dashboards.",
        encoding="utf-8",
    )
    with resume_file.open("rb") as handle:
        resp = client.post(
            "/api/ai/resume/analyze",
            data={"learner_id": str(alex_id), "file": (handle, "sample.txt")},
            headers=alex_headers,
            content_type="multipart/form-data",
        )
    assert resp.status_code == 200
    assert resp.get_json()["filename"] == "sample.txt"

    latest = client.get(
        f"/api/ai/resume/latest?learner_id={alex_id}", headers=alex_headers
    )
    assert latest.status_code == 200
    assert latest.get_json()["analysis"]["filename"] == "sample.txt"


def test_ai_chat_history_and_delete(client, alex_headers, seeded_ids):
    alex_id = seeded_ids["alex_learner_id"]

    reply = client.post(
        "/api/ai/chat",
        json={"learner_id": alex_id, "message": "What should I learn next?"},
        headers=alex_headers,
    )
    assert reply.status_code == 200
    data = reply.get_json()
    assert data["reply"]
    assert isinstance(data["suggested_prompts"], list)

    hist = client.get(
        f"/api/ai/chat/history?learner_id={alex_id}&limit=50", headers=alex_headers
    )
    assert hist.status_code == 200
    messages = hist.get_json()["messages"]
    assert len(messages) == 2
    assert [m["role"] for m in messages] == ["user", "assistant"]

    cleared = client.delete(
        f"/api/ai/chat/history?learner_id={alex_id}", headers=alex_headers
    )
    assert cleared.status_code == 200
    assert cleared.get_json()["deleted"] == 2
