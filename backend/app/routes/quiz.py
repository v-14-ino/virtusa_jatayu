from flask import Blueprint, jsonify, request

from app.extensions import db
from app.models import Learner
from app.schemas import QuizSubmitRequest
from app.security import get_active_current_user, roles_required
from app.services.quiz_service import (
    get_attempt_history,
    get_quiz_for_course,
    submit_quiz,
)

quiz_bp = Blueprint("quiz", __name__, url_prefix="/api/learners/<int:learner_id>")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def _check_learner_ownership(learner_id: int):
    learner = db.session.get(Learner, learner_id)
    if learner is None:
        return None, _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    user = get_active_current_user()
    if user is None:
        return None, _error("UNAUTHORIZED", "Authentication required.", 401)
    if learner.user_id != user.user_id:
        return None, _error(
            "FORBIDDEN", "Not authorized to access this learner's quiz.", 403
        )
    return user, None


@quiz_bp.get("/courses/<int:course_id>/quiz")
@roles_required("learner")
def fetch_course_quiz(learner_id: int, course_id: int):
    _user, err = _check_learner_ownership(learner_id)
    if err is not None:
        return err
    return jsonify(get_quiz_for_course(learner_id, course_id)), 200


@quiz_bp.post("/courses/<int:course_id>/quiz/submit")
@roles_required("learner")
def submit_course_quiz(learner_id: int, course_id: int):
    user, err = _check_learner_ownership(learner_id)
    if err is not None:
        return err
    payload = request.get_json(silent=True) or {}
    parsed = QuizSubmitRequest.model_validate(payload)
    result = submit_quiz(
        learner_id=learner_id,
        course_id=course_id,
        answers=parsed.answers,
        actor_user_id=user.user_id,
    )
    return jsonify(result), 200


@quiz_bp.get("/assessment-attempts")
@roles_required("learner")
def fetch_assessment_attempts(learner_id: int):
    _user, err = _check_learner_ownership(learner_id)
    if err is not None:
        return err
    raw_limit = request.args.get("limit", "50")
    try:
        limit = int(raw_limit)
    except ValueError:
        return _error("BAD_REQUEST", "limit must be an integer between 1 and 200.", 400)
    if limit < 1 or limit > 200:
        return _error("BAD_REQUEST", "limit must be an integer between 1 and 200.", 400)
    return jsonify(get_attempt_history(learner_id, limit=limit)), 200
