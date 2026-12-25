from typing import Any

from io import BytesIO

from flask import Blueprint, jsonify, request, send_file
from flask_jwt_extended import get_jwt_identity, jwt_required
from sqlalchemy import select

from app.extensions import db
from app.models import Learner, LearnerSkill, Role, Skill
from app.schemas import LearnerCreate, SkillsUpdate, TargetRoleUpdate
from app.services.auth_service import can_access_learner, get_learner_id_for_user
from app.services.gap_analyzer import get_gaps_response, load_learner_with_relations
from app.services.pdf_report import PdfReportError, build_report_pdf
from app.services.recommender import build_recommendations
from app.services.report import build_report
from app.services.role_resolver import resolve_role

learners_bp = Blueprint("learners", __name__, url_prefix="/api/learners")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def _serialize_learner(learner: Learner) -> dict[str, Any]:
    return {
        "learner_id": learner.learner_id,
        "name": learner.name,
        "email": learner.email,
        "target_role_id": learner.target_role_id,
        "target_role": learner.target_role.role_name
        if learner.target_role is not None
        else None,
        "current_skills": [
            {
                "skill_id": ls.skill_id,
                "skill_name": ls.skill.skill_name,
                "proficiency": ls.proficiency,
                "verified": ls.verified,
            }
            for ls in sorted(learner.skills, key=lambda item: item.skill_id)
        ],
    }


@learners_bp.post("")
def create_learner():
    payload = request.get_json(silent=True) or {}
    parsed = LearnerCreate.model_validate(payload)

    duplicate = db.session.scalar(
        select(Learner).where(Learner.email == parsed.email)
    )
    if duplicate is not None:
        return _error(
            "CONFLICT", f"Learner with email '{parsed.email}' already exists.", 409
        )

    target_role_id = parsed.target_role_id
    if target_role_id is not None:
        role = db.session.get(Role, target_role_id)
        if role is None:
            return _error("NOT_FOUND", f"Role {target_role_id} not found.", 404)
    else:
        resolved = resolve_role(parsed.target_role_text or "", dry_run=False)
        target_role_id = resolved["role"]["role_id"]
        if target_role_id is None:
            return _error(
                "BAD_REQUEST",
                "Could not resolve target_role_text to a valid role.",
                400,
            )

    learner = Learner(
        name=parsed.name,
        email=parsed.email,
        target_role_id=target_role_id,
    )
    db.session.add(learner)
    db.session.commit()

    return (
        jsonify(
            {
                "learner_id": learner.learner_id,
                "name": learner.name,
                "email": learner.email,
                "target_role_id": learner.target_role_id,
            }
        ),
        201,
    )


@learners_bp.get("/me")
@jwt_required()
def get_my_learner():
    user_id = int(get_jwt_identity())
    learner_id = get_learner_id_for_user(user_id)
    if learner_id is None:
        return _error(
            "NOT_FOUND", "No learner profile is linked to this account.", 404
        )
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    return jsonify(_serialize_learner(learner)), 200


@learners_bp.get("/<int:learner_id>")
def get_learner(learner_id: int):
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    return jsonify(_serialize_learner(learner)), 200


@learners_bp.put("/<int:learner_id>/skills")
@jwt_required()
def update_skills(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to modify this learner.", 403)
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)

    payload = request.get_json(silent=True) or {}
    parsed = SkillsUpdate.model_validate(payload)

    deduped: dict[int, str] = {}
    for item in parsed.skills:
        deduped[item.skill_id] = item.proficiency

    if deduped:
        valid_ids = set(
            db.session.scalars(
                select(Skill.skill_id).where(Skill.skill_id.in_(list(deduped.keys())))
            ).all()
        )
        missing = [sid for sid in deduped if sid not in valid_ids]
        if missing:
            return _error(
                "BAD_REQUEST", f"Unknown skill_id(s): {missing}.", 400
            )

    prev_map = {ls.skill_id: ls for ls in learner.skills}

    for existing in list(learner.skills):
        if existing.skill_id not in deduped:
            db.session.delete(existing)
    db.session.flush()

    for skill_id, proficiency in deduped.items():
        existing = prev_map.get(skill_id)
        if existing is not None:
            existing.verified = (
                existing.verified if existing.proficiency == proficiency else False
            )
            existing.proficiency = proficiency
        else:
            db.session.add(
                LearnerSkill(
                    learner_id=learner_id,
                    skill_id=skill_id,
                    proficiency=proficiency,
                    verified=False,
                )
            )

    learner.initial_gap_count = None
    db.session.commit()

    refreshed = load_learner_with_relations(learner_id)
    assert refreshed is not None
    return jsonify(_serialize_learner(refreshed)), 200


@learners_bp.put("/<int:learner_id>/target-role")
@jwt_required()
def update_target_role(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to modify this learner.", 403)
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)

    payload = request.get_json(silent=True) or {}
    parsed = TargetRoleUpdate.model_validate(payload)

    role = db.session.get(Role, parsed.target_role_id)
    if role is None:
        return _error(
            "NOT_FOUND", f"Role {parsed.target_role_id} not found.", 404
        )

    learner.target_role_id = role.role_id
    learner.initial_gap_count = None
    db.session.commit()

    refreshed = load_learner_with_relations(learner_id)
    assert refreshed is not None
    return jsonify(_serialize_learner(refreshed)), 200


@learners_bp.get("/<int:learner_id>/gaps")
def get_gaps(learner_id: int):
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    return jsonify(get_gaps_response(learner)), 200


@learners_bp.get("/<int:learner_id>/recommendations")
def get_recommendations(learner_id: int):
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    return jsonify(build_recommendations(learner)), 200


@learners_bp.get("/<int:learner_id>/report")
@jwt_required()
def get_report(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to view this report.", 403)
    learner = load_learner_with_relations(learner_id)
    if learner is None:
        return _error("NOT_FOUND", f"Learner {learner_id} not found.", 404)
    return jsonify(build_report(learner)), 200


@learners_bp.get("/<int:learner_id>/report/pdf")
@jwt_required()
def get_report_pdf(learner_id: int):
    user_id = int(get_jwt_identity())
    if not can_access_learner(user_id, learner_id):
        return _error("FORBIDDEN", "Not authorized to download this report.", 403)
    try:
        pdf_bytes = build_report_pdf(learner_id)
    except PdfReportError as exc:
        code = "BAD_REQUEST" if exc.status == 400 else "NOT_FOUND"
        return _error(code, exc.message, exc.status)

    return send_file(
        BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"smartlms_report_{learner_id}.pdf",
    )
