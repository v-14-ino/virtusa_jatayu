from flask import Blueprint, jsonify, request
from flask_jwt_extended import get_jwt_identity, jwt_required

from app.extensions import db
from app.models import Course, Learner
from app.schemas import EnrollmentCreate, ProgressUpdate
from app.services.auth_service import can_access_learner
from app.services.progress import enroll_learner, update_enrollment_progress

learning_bp = Blueprint(
    "learning", __name__, url_prefix="/api/learners/<int:learner_id>"
)


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


@learning_bp.post("/enrollments")
@jwt_required()
def create_enrollment(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to enroll this learner.", 403)
    learner = db.session.get(Learner, learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)

    payload = request.get_json(silent=True) or {}
    parsed = EnrollmentCreate.model_validate(payload)

    course = db.session.get(Course, parsed.course_id)
    if course is None:
        return _error("NOT_FOUND", f"Course {parsed.course_id} not found.", 404)

    result, created = enroll_learner(learner_id, parsed.course_id)
    return jsonify(result), (201 if created else 200)


@learning_bp.put("/enrollments/<int:course_id>")
@jwt_required()
def update_enrollment(learner_id: int, course_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to update this enrollment.", 403)
    learner = db.session.get(Learner, learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)

    payload = request.get_json(silent=True) or {}
    parsed = ProgressUpdate.model_validate(payload)

    result = update_enrollment_progress(
        learner,
        course_id,
        status=parsed.status,
        assessment_score=parsed.assessment_score,
    )
    if result is None:
        return _error(
            "NOT_FOUND",
            f"Enrollment for learner {learner_id} and course {course_id} not found.",
            404,
        )
    return jsonify(result), 200
