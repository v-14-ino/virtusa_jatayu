from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.schemas import LoginRequest, RegisterRequest
from app.services.auth_service import (
    authenticate_user,
    get_current_user_payload,
    register_learner_user,
    register_trainer_user,
)

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


@auth_bp.post("/register")
def register():
    payload = request.get_json(silent=True) or {}
    parsed = RegisterRequest.model_validate(payload)

    role = parsed.role.lower()
    if role not in ("learner", "trainer"):
        return _error(
            "BAD_REQUEST",
            "Self-registration is allowed only for learner or trainer.",
            400,
        )

    if role == "trainer":
        assert parsed.trainer_profile is not None
        assert parsed.requested_qualifications is not None
        result, err_code, err_message = register_trainer_user(
            full_name=parsed.full_name,
            email=parsed.email,
            password=parsed.password,
            trainer_profile=parsed.trainer_profile.model_dump(),
            requested_qualifications=[
                q.model_dump() for q in parsed.requested_qualifications
            ],
        )
        if err_message is not None:
            status = 409 if err_code == "CONFLICT" else 400
            return _error(err_code or "BAD_REQUEST", err_message, status)
        return jsonify(result), 201

    result, err_message = register_learner_user(
        full_name=parsed.full_name,
        email=parsed.email,
        password=parsed.password,
    )
    if err_message is not None:
        return _error("CONFLICT", err_message, 409)

    return jsonify(result), 201


@auth_bp.post("/login")
def login():
    payload = request.get_json(silent=True) or {}
    parsed = LoginRequest.model_validate(payload)

    result = authenticate_user(email=parsed.email, password=parsed.password)
    if result is None:
        return _error("UNAUTHORIZED", "Invalid email or password.", 401)

    return jsonify(result), 200


@auth_bp.get("/me")
@jwt_required()
def me():
    user_id = int(get_jwt_identity())
    result = get_current_user_payload(user_id)
    if result is None:
        return _error("UNAUTHORIZED", "User account not found.", 401)
    return jsonify(result), 200
