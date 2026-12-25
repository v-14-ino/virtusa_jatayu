from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity

from app.schemas import (
    AdminLearnerCreate,
    AdminLearnerUpdate,
    AdminTrainerCreate,
    AdminTrainerUpdate,
    CourseApprovalRequest,
    CourseVisibilityRequest,
    TrainerQualificationDecisionRequest,
)
from app.security import admin_only
from app.services.admin_service import (
    create_admin_learner,
    create_trainer,
    decide_course_approval,
    decide_trainer_qualification,
    get_overview,
    list_admin_courses,
    list_admin_learners,
    list_audit_logs,
    list_trainers,
    toggle_course_visibility,
    update_admin_learner,
    update_trainer,
)
from app.services.trainer_service import GovernanceError

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


@admin_bp.get("/overview")
@admin_only
def overview():
    return jsonify(get_overview()), 200


@admin_bp.get("/trainers")
@admin_only
def get_trainers():
    return jsonify(list_trainers()), 200


@admin_bp.post("/trainers")
@admin_only
def post_trainer():
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = AdminTrainerCreate.model_validate(payload)
    try:
        result = create_trainer(actor_id, parsed.model_dump())
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 201


@admin_bp.put("/trainers/<int:user_id>")
@admin_only
def put_trainer(user_id: int):
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = AdminTrainerUpdate.model_validate(payload)
    try:
        result = update_trainer(
            actor_id, user_id, parsed.model_dump(exclude_unset=True)
        )
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 200


@admin_bp.put("/trainers/<int:user_id>/qualifications/<int:skill_id>")
@admin_only
def put_trainer_qualification_decision(user_id: int, skill_id: int):
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = TrainerQualificationDecisionRequest.model_validate(payload)
    try:
        result = decide_trainer_qualification(
            actor_id, user_id, skill_id, parsed.decision, parsed.note
        )
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 200


@admin_bp.get("/learners")
@admin_only
def get_learners():
    return jsonify(list_admin_learners()), 200


@admin_bp.post("/learners")
@admin_only
def post_learner():
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = AdminLearnerCreate.model_validate(payload)
    try:
        result = create_admin_learner(actor_id, parsed.model_dump())
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 201


@admin_bp.put("/learners/<int:learner_id>")
@admin_only
def put_learner(learner_id: int):
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = AdminLearnerUpdate.model_validate(payload)
    try:
        result = update_admin_learner(
            actor_id, learner_id, parsed.model_dump(exclude_unset=True)
        )
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 200


@admin_bp.get("/courses")
@admin_only
def get_courses():
    status_filter = (request.args.get("status") or "").strip().lower() or None
    if status_filter and status_filter not in ("pending", "approved", "rejected"):
        return _error("BAD_REQUEST", "Invalid status filter.", 400)

    raw_visible = (request.args.get("visible") or "").strip().lower()
    visible_filter: bool | None = None
    if raw_visible in ("true", "1"):
        visible_filter = True
    elif raw_visible in ("false", "0"):
        visible_filter = False
    elif raw_visible:
        return _error("BAD_REQUEST", "Invalid visible filter.", 400)

    return jsonify(list_admin_courses(status_filter, visible_filter)), 200


@admin_bp.put("/courses/<int:course_id>/approval")
@admin_only
def put_course_approval(course_id: int):
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = CourseApprovalRequest.model_validate(payload)
    try:
        result = decide_course_approval(
            actor_id, course_id, parsed.decision, parsed.note
        )
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 200


@admin_bp.put("/courses/<int:course_id>/visibility")
@admin_only
def put_course_visibility(course_id: int):
    actor_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = CourseVisibilityRequest.model_validate(payload)
    try:
        result = toggle_course_visibility(actor_id, course_id, parsed.is_visible)
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), 200


@admin_bp.get("/audit")
@admin_only
def get_audit():
    raw_limit = request.args.get("limit", "100")
    try:
        limit = int(raw_limit)
    except ValueError:
        return _error("BAD_REQUEST", "limit must be an integer.", 400)
    if limit < 1 or limit > 500:
        return _error("BAD_REQUEST", "limit must be between 1 and 500.", 400)
    return jsonify(list_audit_logs(limit)), 200
