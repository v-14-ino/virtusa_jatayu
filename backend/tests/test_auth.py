def test_register_learner_and_duplicate_conflict(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jordan Learner",
            "email": "jordan@test.local",
            "password": "Password@123",
            "role": "learner",
        },
    )
    assert resp.status_code == 201
    raw = resp.get_data(as_text=True)
    assert "password_hash" not in raw
    body = resp.get_json()
    assert body["token"]
    assert body["learner_id"] > 0
    assert body["user"]["role"] == "learner"

    dup = client.post(
        "/api/auth/register",
        json={
            "full_name": "Jordan Duplicate",
            "email": "JORDAN@test.local",
            "password": "Password@123",
            "role": "learner",
        },
    )
    assert dup.status_code == 409


def test_register_trainer_pending_quals_and_profile(client, seeded_ids):
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Self Trainer",
            "email": "self.trainer@test.local",
            "password": "Password@123",
            "role": "trainer",
            "trainer_profile": {
                "specialization": "Cloud Analytics Trainer",
                "experience_years": 6,
            },
            "requested_qualifications": [
                {
                    "skill_id": seeded_ids["python_skill_id"],
                    "proficiency": "Advanced",
                    "years_experience": 6,
                },
                {
                    "skill_id": seeded_ids["sql_skill_id"],
                    "proficiency": "Intermediate",
                },
            ],
        },
    )
    assert resp.status_code == 201
    assert "password_hash" not in resp.get_data(as_text=True)
    data = resp.get_json()
    assert data["learner_id"] is None
    assert data["user"]["role"] == "trainer"
    assert data["trainer_profile"]["specialization"] == "Cloud Analytics Trainer"
    assert data["pending_qualifications_count"] == 2

    me = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {data['token']}"},
    )
    assert me.status_code == 200
    assert "password_hash" not in me.get_data(as_text=True)
    assert me.get_json()["trainer_profile"]["experience_years"] == 6


def test_register_admin_rejected(client):
    resp = client.post(
        "/api/auth/register",
        json={
            "full_name": "Nope Admin",
            "email": "nope@test.local",
            "password": "Password@123",
            "role": "admin",
        },
    )
    assert resp.status_code == 400


def test_login_ok_wrong_and_inactive(app, client, register_learner):
    created = register_learner("Active User", "active@test.local")
    user_id = created["user"]["user_id"]

    ok = client.post(
        "/api/auth/login",
        json={"email": "active@test.local", "password": "Password@123"},
    )
    assert ok.status_code == 200
    assert "password_hash" not in ok.get_data(as_text=True)

    wrong = client.post(
        "/api/auth/login",
        json={"email": "active@test.local", "password": "WrongPassword"},
    )
    assert wrong.status_code == 401

    from app.extensions import db
    from app.models import User

    with app.app_context():
        user = db.session.get(User, user_id)
        user.is_active = False
        db.session.commit()

    inactive = client.post(
        "/api/auth/login",
        json={"email": "active@test.local", "password": "Password@123"},
    )
    assert inactive.status_code == 403

    old_tok = client.get("/api/auth/me", headers=created["headers"])
    assert old_tok.status_code == 401


def test_token_and_rbac_guards(client, admin_headers, trainer_headers, alex_headers):
    assert client.get("/api/auth/me").status_code == 401
    assert (
        client.get(
            "/api/auth/me",
            headers={"Authorization": "Bearer not-a-valid-jwt"},
        ).status_code
        == 401
    )

    assert client.get("/api/trainer/profile", headers=trainer_headers).status_code == 200
    assert client.get("/api/admin/overview", headers=admin_headers).status_code == 200

    assert client.get("/api/trainer/profile", headers=alex_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=alex_headers).status_code == 403
    assert client.get("/api/admin/overview", headers=trainer_headers).status_code == 403
