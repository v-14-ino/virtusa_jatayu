import re


def test_detect_language_all_six():
    from app.services.lms_knowledge import detect_language

    assert detect_language("Smart LMS के बारे में बताएं") == "hi"
    assert detect_language("Smart LMS பற்றி விளக்கவும்") == "ta"
    assert detect_language("Smart LMS గురించి చెప్పండి") == "te"
    assert detect_language("¿Qué es Smart LMS? Explícame las funciones") == "es"
    assert detect_language("Comment expliquer Smart LMS pour apprendre") == "fr"
    assert detect_language("Explain Smart LMS features") == "en"


def test_languages_endpoint_is_public(client):
    resp = client.get("/api/ai/languages")
    assert resp.status_code == 200
    data = resp.get_json()
    assert isinstance(data, list)
    assert len(data) >= 6
    codes = {item["code"] for item in data}
    assert {"en", "hi", "ta", "te", "es", "fr"}.issubset(codes)
    for item in data:
        assert item.get("native_name")


def test_retrieve_topics_matches_expected_domains():
    from app.services.lms_knowledge import retrieve_topics

    quiz_ids = [t["id"] for t in retrieve_topics("How do I take a quiz?")]
    assert "quiz" in quiz_ids

    pdf_ids = [t["id"] for t in retrieve_topics("download pdf report")]
    assert "reports_pdf" in pdf_ids


def test_empty_env_vars_and_base_url_normalization(monkeypatch):
    from app.services import llm_provider

    monkeypatch.setenv("LLM_PROVIDER", "auto")
    monkeypatch.setenv("OPENAI_API_KEY", "")
    monkeypatch.setenv("GEMINI_API_KEY", "   ")
    monkeypatch.setenv("LLM_API_KEY", "")
    monkeypatch.setenv("OLLAMA_BASE_URL", "")
    assert llm_provider.is_configured() == (False, "local", None)

    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("LLM_API_KEY", "sk-test-dummy")
    monkeypatch.setenv("LLM_BASE_URL", "https://api.openai.com")
    resolved = llm_provider.resolve_provider()
    assert resolved is not None
    provider_name, _model, base_url, _key = resolved
    assert provider_name == "openai"
    assert base_url.endswith("/v1")


def test_chat_explain_lms_multilingual_and_power_bi_preserved(
    client, alex_headers, seeded_ids
):
    alex_id = seeded_ids["alex_learner_id"]

    # English LMS overview
    en_resp = client.post(
        "/api/ai/chat",
        json={"learner_id": alex_id, "message": "Explain Smart LMS"},
        headers=alex_headers,
    )
    assert en_resp.status_code == 200
    en_data = en_resp.get_json()
    assert en_data["language"] == "en"
    assert en_data["provider"] == "local"
    assert "Smart LMS" in en_data["reply"]
    assert any(role in en_data["reply"] for role in ("Learner", "Trainer", "Admin"))
    assert len(en_data["topics"]) >= 1

    # Hindi explicit override -> Devanagari
    hi_resp = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "Explain Smart LMS",
            "language": "hi",
        },
        headers=alex_headers,
    )
    assert hi_resp.status_code == 200
    hi_data = hi_resp.get_json()
    assert hi_data["language"] == "hi"
    assert re.search(r"[\u0900-\u097F]", hi_data["reply"])

    # Tamil explicit override -> Tamil script
    ta_resp = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "Explain Smart LMS",
            "language": "ta",
        },
        headers=alex_headers,
    )
    assert ta_resp.status_code == 200
    ta_data = ta_resp.get_json()
    assert ta_data["language"] == "ta"
    assert re.search(r"[\u0B80-\u0BFF]", ta_data["reply"])

    # Fresh-seed Alex has 2 gaps (Statistics + Power BI); "What are my gaps?" includes Power BI
    fresh_gaps = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "What are my gaps?",
            "language": "auto",
        },
        headers=alex_headers,
    )
    assert fresh_gaps.status_code == 200
    assert "Power BI" in fresh_gaps.get_json()["reply"]

    # Build live baseline for Alex (Statistics completed with score 85) -> Power BI is next step
    enroll = client.post(
        f"/api/learners/{alex_id}/enrollments",
        json={"course_id": 1},
        headers=alex_headers,
    )
    assert enroll.status_code in (200, 201)
    complete = client.put(
        f"/api/learners/{alex_id}/enrollments/1",
        json={"status": "Completed", "assessment_score": 85},
        headers=alex_headers,
    )
    assert complete.status_code == 200

    next_resp = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "What should I learn next?",
            "language": "auto",
        },
        headers=alex_headers,
    )
    assert next_resp.status_code == 200
    assert "Power BI" in next_resp.get_json()["reply"]

    gaps_resp = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "What are my gaps?",
            "language": "auto",
        },
        headers=alex_headers,
    )
    assert gaps_resp.status_code == 200
    assert "Power BI" in gaps_resp.get_json()["reply"]

    # Invalid language code -> 400
    bad_lang = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "Explain Smart LMS",
            "language": "zz",
        },
        headers=alex_headers,
    )
    assert bad_lang.status_code == 400

    # History grew by 2 per valid chat (6 valid chats -> 12 messages)
    hist = client.get(
        f"/api/ai/chat/history?learner_id={alex_id}&limit=50",
        headers=alex_headers,
    )
    assert hist.status_code == 200
    assert len(hist.get_json()["messages"]) == 12

    cleared = client.delete(
        f"/api/ai/chat/history?learner_id={alex_id}", headers=alex_headers
    )
    assert cleared.status_code == 200
    assert cleared.get_json()["deleted"] == 12


def test_llm_fallback_and_mocked_success(
    client, alex_headers, seeded_ids, monkeypatch
):
    from app.services import llm_provider

    alex_id = seeded_ids["alex_learner_id"]
    dummy_key = "sk-super-secret-never-leak"
    monkeypatch.setenv("LLM_API_KEY", dummy_key)

    # 1) Fallback on error
    monkeypatch.setattr(
        llm_provider, "is_configured", lambda: (True, "openai", "test-model")
    )

    def _fail_llm(_sys, _hist, _msg, timeout=None):
        raise RuntimeError("LLM call failed: network error")

    monkeypatch.setattr(llm_provider, "call_llm", _fail_llm)
    fb_resp = client.post(
        "/api/ai/chat",
        json={"learner_id": alex_id, "message": "Explain Smart LMS"},
        headers=alex_headers,
    )
    assert fb_resp.status_code == 200
    fb_body = fb_resp.get_json()
    assert fb_body["provider"] == "local"
    assert dummy_key not in fb_resp.get_data(as_text=True)

    # 2) Mocked success verifies prompt + history excludes current message
    captured: dict[str, object] = {}

    def _ok_llm(system_prompt, history, user_message, timeout=None):
        captured["system_prompt"] = system_prompt
        captured["history"] = history
        captured["user_message"] = user_message
        return "MOCKED LLM REPLY"

    monkeypatch.setattr(llm_provider, "call_llm", _ok_llm)
    ok_resp = client.post(
        "/api/ai/chat",
        json={
            "learner_id": alex_id,
            "message": "Explain Smart LMS in detail",
            "language": "en",
        },
        headers=alex_headers,
    )
    assert ok_resp.status_code == 200
    ok_body = ok_resp.get_json()
    assert ok_body["reply"] == "MOCKED LLM REPLY"
    assert ok_body["provider"].startswith("llm:")
    assert dummy_key not in ok_resp.get_data(as_text=True)

    assert "Smart LMS" in str(captured["system_prompt"])
    assert "English" in str(captured["system_prompt"])
    assert captured["user_message"] == "Explain Smart LMS in detail"
    hist_passed = captured["history"]
    assert isinstance(hist_passed, list)
    assert all(
        m.get("content") != "Explain Smart LMS in detail" for m in hist_passed
    )
