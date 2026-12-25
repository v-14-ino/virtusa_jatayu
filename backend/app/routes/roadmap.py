from flask import Blueprint, jsonify
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.services.auth_service import can_access_learner
from app.services.roadmap import get_roadmap

roadmap_bp = Blueprint(
    "roadmap", __name__, url_prefix="/api/learners/<int:learner_id>"
)


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


@roadmap_bp.get("/roadmap")
@jwt_required()
def fetch_roadmap(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to view this roadmap.", 403)

    payload, err_message, status = get_roadmap(learner_id)
    if err_message is not None:
        code = "BAD_REQUEST" if status == 400 else "NOT_FOUND"
        return _error(code, err_message, status)

    return jsonify(payload), 200
