from flask import Blueprint, jsonify, request
from pydantic import ValidationError

from app.extensions import db
from app.models import Learner
from app.schemas import AiChatRequest, ResumeAnalyzeJsonRequest
from app.security import get_active_current_user, roles_required
from app.services.ai_coach import (
    chat_with_coach,
    clear_chat_history,
    get_chat_history,
)
from app.services.audit_service import log_action
from app.services.gap_analyzer import load_learner_with_relations
from app.services.lms_knowledge import LANGUAGE_MAP, LANGUAGES
from app.services.resume_analyzer import (
    ResumeAnalyzerError,
    analyze_resume_text,
    extract_text_from_upload,
    get_latest_resume_analysis,
    persist_resume_analysis,
)

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def _parse_positive_int(raw: object, field_name: str = "learner_id") -> int | None:
    if raw is None or isinstance(raw, bool):
        return None
    try:
        value = int(str(raw).strip())
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


def _resolve_owned_learner(learner_id: int) -> tuple[Learner | None, tuple | None]:
    user = get_active_current_user()
    if user is None:
        return None, _error("UNAUTHORIZED", "Account is inactive or no longer exists.", 401)
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return None, _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    if learner.user_id != user.user_id:
        return None, _error(
            "FORBIDDEN",
            "Not authorized to access another learner's AI tools.",
            403,
        )
    return learner, None


@ai_bp.post("/resume/analyze")
@roles_required("learner")
def post_resume_analyze():
    user = get_active_current_user()
    if user is None:
        return _error("UNAUTHORIZED", "Account is inactive or no longer exists.", 401)

    content_type = (request.content_type or "").lower()
    is_multipart = "multipart/form-data" in content_type

    filename: str | None = None
    text = ""
    learner_id: int | None = None

    if is_multipart:
        learner_id = _parse_positive_int(request.form.get("learner_id"))
        if learner_id is None:
            return _error("BAD_REQUEST", "Valid positive integer learner_id is required.", 400)

        uploaded = request.files.get("file")
        raw_text = (request.form.get("text") or "").strip()
        has_file = uploaded is not None and bool((uploaded.filename or "").strip())
        has_text = len(raw_text) > 0

        if has_file and has_text:
            return _error("BAD_REQUEST", "Provide either a file or text, not both.", 400)
        if not has_file and not has_text:
            return _error("BAD_REQUEST", "Upload a resume file or provide text.", 400)

        learner, err_resp = _resolve_owned_learner(learner_id)
        if err_resp is not None or learner is None:
            return err_resp

        if has_file and uploaded is not None:
            try:
                text, filename = extract_text_from_upload(uploaded)
            except ResumeAnalyzerError as exc:
                return _error(exc.code, exc.message, exc.status)
        else:
            if len(raw_text) < 40:
                return _error(
                    "BAD_REQUEST",
                    "Resume text must be at least 40 characters.",
                    400,
                )
            text = raw_text
    else:
        payload = request.get_json(silent=True)
        if not isinstance(payload, dict):
            return _error("BAD_REQUEST", "Invalid JSON payload.", 400)
        try:
            parsed = ResumeAnalyzeJsonRequest.model_validate(payload)
        except ValidationError as exc:
            return _error("VALIDATION_ERROR", str(exc.errors()), 400)

        learner_id = parsed.learner_id
        learner, err_resp = _resolve_owned_learner(learner_id)
        if err_resp is not None or learner is None:
            return err_resp
        text = parsed.text
        filename = parsed.filename

    result = analyze_resume_text(text, learner)
    record = persist_resume_analysis(learner.learner_id, filename, result)

    log_action(
        actor_user_id=user.user_id,
        action="ai.resume_analyzed",
        entity_type="resume_analysis",
        entity_id=record.id,
        details=(
            f"filename={filename or 'pasted_text'}, "
            f"extracted_count={record.extracted_count}, "
            f"match_score={record.match_score}"
        ),
    )
    db.session.commit()

    return (
        jsonify(
            {
                "analysis_id": record.id,
                "filename": record.filename,
                "created_at": record.created_at.isoformat() if record.created_at else None,
                **result,
            }
        ),
        200,
    )


@ai_bp.get("/resume/latest")
@roles_required("learner")
def get_resume_latest():
    learner_id = _parse_positive_int(request.args.get("learner_id"))
    if learner_id is None:
        return _error("BAD_REQUEST", "Valid positive integer learner_id is required.", 400)

    learner, err_resp = _resolve_owned_learner(learner_id)
    if err_resp is not None or learner is None:
        return err_resp

    analysis = get_latest_resume_analysis(learner.learner_id)
    return jsonify({"analysis": analysis}), 200


@ai_bp.get("/languages")
def get_languages():
    return jsonify(LANGUAGES), 200


@ai_bp.post("/chat")
@roles_required("learner")
def post_chat():
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return _error("BAD_REQUEST", "Invalid JSON payload.", 400)
    try:
        parsed = AiChatRequest.model_validate(payload)
    except ValidationError as exc:
        return _error("VALIDATION_ERROR", str(exc.errors()), 400)

    if parsed.language != "auto" and parsed.language not in LANGUAGE_MAP:
        return _error(
            "BAD_REQUEST",
            f"Unsupported language '{parsed.language}'.",
            400,
        )

    learner, err_resp = _resolve_owned_learner(parsed.learner_id)
    if err_resp is not None or learner is None:
        return err_resp

    result = chat_with_coach(learner, parsed.message, language=parsed.language)
    return jsonify(result), 200


@ai_bp.get("/chat/history")
@roles_required("learner")
def get_history():
    learner_id = _parse_positive_int(request.args.get("learner_id"))
    if learner_id is None:
        return _error("BAD_REQUEST", "Valid positive integer learner_id is required.", 400)

    raw_limit = request.args.get("limit", "50")
    try:
        limit = int(raw_limit)
    except ValueError:
        return _error("BAD_REQUEST", "limit must be an integer.", 400)
    if limit < 1 or limit > 200:
        return _error("BAD_REQUEST", "limit must be between 1 and 200.", 400)

    learner, err_resp = _resolve_owned_learner(learner_id)
    if err_resp is not None or learner is None:
        return err_resp

    messages = get_chat_history(learner.learner_id, limit=limit)
    return jsonify({"learner_id": learner.learner_id, "messages": messages}), 200


@ai_bp.delete("/chat/history")
@roles_required("learner")
def delete_history():
    learner_id = _parse_positive_int(request.args.get("learner_id"))
    if learner_id is None:
        return _error("BAD_REQUEST", "Valid positive integer learner_id is required.", 400)

    learner, err_resp = _resolve_owned_learner(learner_id)
    if err_resp is not None or learner is None:
        return err_resp

    deleted = clear_chat_history(learner.learner_id)
    return jsonify({"deleted": deleted}), 200
