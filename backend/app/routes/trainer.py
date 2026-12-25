from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity

from app.schemas import TrainerAssignmentCreate, TrainerCourseWrite
from app.security import trainer_only
from app.services.trainer_service import (
    GovernanceError,
    assign_course_to_learner,
    create_trainer_course,
    get_trainer_profile_payload,
    list_assignable_courses,
    list_learners_summary,
    list_own_courses,
    list_qualifications,
    update_trainer_course,
)

trainer_bp = Blueprint("trainer", __name__, url_prefix="/api/trainer")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


@trainer_bp.get("/profile")
@trainer_only
def get_profile():
    user_id = int(get_jwt_identity())
    return jsonify(get_trainer_profile_payload(user_id)), 200


@trainer_bp.get("/qualifications")
@trainer_only
def get_qualifications():
    user_id = int(get_jwt_identity())
    return jsonify(list_qualifications(user_id)), 200


@trainer_bp.get("/assignable-courses")
@trainer_only
def get_assignable_courses():
    user_id = int(get_jwt_identity())
    return jsonify(list_assignable_courses(user_id)), 200


@trainer_bp.get("/courses")
@trainer_only
def get_courses():
    user_id = int(get_jwt_identity())
    return jsonify(list_own_courses(user_id)), 200


@trainer_bp.post("/courses")
@trainer_only
def post_course():
    user_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = TrainerCourseWrite.model_validate(payload)
    try:
        course = create_trainer_course(user_id, parsed.model_dump())
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(course), 201


@trainer_bp.put("/courses/<int:course_id>")
@trainer_only
def put_course(course_id: int):
    user_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = TrainerCourseWrite.model_validate(payload)
    try:
        course = update_trainer_course(user_id, course_id, parsed.model_dump())
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(course), 200


@trainer_bp.get("/learners")
@trainer_only
def get_learners():
    return jsonify(list_learners_summary()), 200


@trainer_bp.post("/assignments")
@trainer_only
def post_assignment():
    user_id = int(get_jwt_identity())
    payload = request.get_json(silent=True) or {}
    parsed = TrainerAssignmentCreate.model_validate(payload)
    try:
        result, created = assign_course_to_learner(
            user_id, parsed.learner_id, parsed.course_id
        )
    except GovernanceError as exc:
        return _error(exc.code, exc.message, exc.status)
    return jsonify(result), (201 if created else 200)
