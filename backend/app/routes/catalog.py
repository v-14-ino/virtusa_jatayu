from typing import Any

from flask import Blueprint, jsonify, request
from sqlalchemy import or_, select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import Role, RoleAlias, RoleSkill, Skill
from app.schemas import ResolveRoleRequest
from app.services.role_resolver import normalize_text, resolve_role

catalog_bp = Blueprint("catalog", __name__, url_prefix="/api")


def _error(code: str, message: str, status: int):
    return jsonify({"error": {"code": code, "message": message}}), status


def _serialize_role(role: Role) -> dict[str, Any]:
    return {
        "role_id": role.role_id,
        "role_name": role.role_name,
        "category": role.category,
        "is_custom": role.is_custom,
        "required_skills": [
            {
                "skill_id": rs.skill_id,
                "skill_name": rs.skill.skill_name,
                "required_proficiency": rs.required_proficiency,
            }
            for rs in sorted(role.required_skills, key=lambda item: item.skill_id)
        ],
    }


def _to_title_case(text: str) -> str:
    words = [w for w in text.strip().split() if w]
    return " ".join(
        w.upper() if len(w) <= 2 and w.isalpha() else w[0].upper() + w[1:].lower()
        for w in words
    )


@catalog_bp.get("/skills")
def list_skills():
    rows = db.session.scalars(select(Skill).order_by(Skill.skill_id)).all()
    return (
        jsonify(
            [
                {
                    "skill_id": s.skill_id,
                    "skill_name": s.skill_name,
                    "category": s.category,
                }
                for s in rows
            ]
        ),
        200,
    )


@catalog_bp.get("/roles")
def list_roles():
    q = (request.args.get("q") or "").strip()
    raw_limit = request.args.get("limit", "20")
    try:
        limit = int(raw_limit)
    except ValueError:
        return _error("BAD_REQUEST", "limit must be an integer.", 400)
    limit = max(1, min(limit, 200))

    stmt = (
        select(Role)
        .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
        .order_by(Role.role_id)
    )
    if q:
        pattern = f"%{q.lower()}%"
        norm_q = normalize_text(q)
        alias_pattern = f"%{norm_q}%" if norm_q else pattern
        alias_role_ids = select(RoleAlias.role_id).where(
            RoleAlias.alias_normalized.ilike(alias_pattern)
        )
        stmt = stmt.where(
            or_(
                Role.role_name.ilike(pattern),
                Role.category.ilike(pattern),
                Role.role_id.in_(alias_role_ids),
            )
        )

    roles = db.session.scalars(stmt.limit(limit)).unique().all()
    return jsonify([_serialize_role(role) for role in roles]), 200


@catalog_bp.get("/roles/<int:role_id>")
def get_role(role_id: int):
    role = db.session.scalar(
        select(Role)
        .where(Role.role_id == role_id)
        .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
    )
    if role is None:
        return _error("NOT_FOUND", f"Role {role_id} not found.", 404)
    return jsonify(_serialize_role(role)), 200


@catalog_bp.post("/roles/resolve")
def resolve_role_endpoint():
    payload = request.get_json(silent=True) or {}
    parsed = ResolveRoleRequest.model_validate(payload)
    normalized = normalize_text(parsed.role_text)

    result = resolve_role(parsed.role_text, dry_run=True)

    if result["match_type"] in ("exact", "alias", "fuzzy"):
        return jsonify(result), 200

    if result["match_type"] == "inferred":
        if parsed.dry_run:
            return jsonify(result), 200

        existing = db.session.scalar(
            select(Role)
            .where(
                or_(
                    Role.normalized_name == normalized,
                    Role.role_name.ilike(result["role"]["role_name"]),
                )
            )
            .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
        )
        if existing is not None:
            return (
                jsonify(
                    {
                        "match_type": "exact",
                        "confidence": 1.0,
                        "role": _serialize_role(existing),
                    }
                ),
                200,
            )

        selected_skill_ids = (
            list(dict.fromkeys(parsed.manual_skill_ids))
            if parsed.manual_skill_ids
            else [s["skill_id"] for s in result["role"]["required_skills"]]
        )
        if not selected_skill_ids:
            return _error("BAD_REQUEST", "At least one skill is required.", 400)

        skill_rows = db.session.scalars(
            select(Skill).where(Skill.skill_id.in_(selected_skill_ids))
        ).all()
        if len(skill_rows) != len(selected_skill_ids):
            return _error("BAD_REQUEST", "One or more skill IDs do not exist.", 400)

        new_role = Role(
            role_name=result["role"]["role_name"],
            category="Custom",
            is_custom=True,
            normalized_name=normalized,
            source_text=parsed.role_text,
        )
        db.session.add(new_role)
        db.session.flush()

        existing_alias = db.session.scalar(
            select(RoleAlias).where(RoleAlias.alias_normalized == normalized)
        )
        if existing_alias is None:
            db.session.add(
                RoleAlias(alias_normalized=normalized, role_id=new_role.role_id)
            )

        for skill in sorted(skill_rows, key=lambda item: item.skill_id):
            db.session.add(
                RoleSkill(
                    role_id=new_role.role_id,
                    skill_id=skill.skill_id,
                    required_proficiency="Intermediate",
                )
            )
        db.session.commit()

        persisted = db.session.scalar(
            select(Role)
            .where(Role.role_id == new_role.role_id)
            .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
        )
        return (
            jsonify(
                {
                    "match_type": "inferred",
                    "confidence": 0.7,
                    "role": _serialize_role(persisted) if persisted else result["role"],
                }
            ),
            200,
        )

    manual_ids = list(dict.fromkeys(parsed.manual_skill_ids))
    if not manual_ids:
        return jsonify(result), 200

    skill_rows = db.session.scalars(
        select(Skill).where(Skill.skill_id.in_(manual_ids))
    ).all()
    if len(skill_rows) != len(manual_ids):
        return _error("BAD_REQUEST", "One or more manual_skill_ids do not exist.", 400)

    ordered_skills = sorted(skill_rows, key=lambda item: item.skill_id)
    title_name = _to_title_case(parsed.role_text)

    if parsed.dry_run:
        return (
            jsonify(
                {
                    "match_type": "unknown",
                    "confidence": 0.0,
                    "role": {
                        "role_id": None,
                        "role_name": title_name,
                        "category": "Custom",
                        "is_custom": True,
                        "required_skills": [
                            {
                                "skill_id": s.skill_id,
                                "skill_name": s.skill_name,
                                "required_proficiency": "Intermediate",
                            }
                            for s in ordered_skills
                        ],
                    },
                }
            ),
            200,
        )

    existing = db.session.scalar(
        select(Role)
        .where(
            or_(
                Role.normalized_name == normalized,
                Role.role_name.ilike(title_name),
            )
        )
        .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
    )
    if existing is not None:
        return (
            jsonify(
                {
                    "match_type": "exact",
                    "confidence": 1.0,
                    "role": _serialize_role(existing),
                }
            ),
            200,
        )

    new_role = Role(
        role_name=title_name,
        category="Custom",
        is_custom=True,
        normalized_name=normalized,
        source_text=parsed.role_text,
    )
    db.session.add(new_role)
    db.session.flush()

    existing_alias = db.session.scalar(
        select(RoleAlias).where(RoleAlias.alias_normalized == normalized)
    )
    if existing_alias is None:
        db.session.add(
            RoleAlias(alias_normalized=normalized, role_id=new_role.role_id)
        )

    for s in ordered_skills:
        db.session.add(
            RoleSkill(
                role_id=new_role.role_id,
                skill_id=s.skill_id,
                required_proficiency="Intermediate",
            )
        )
    db.session.commit()

    persisted = db.session.scalar(
        select(Role)
        .where(Role.role_id == new_role.role_id)
        .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
    )
    return (
        jsonify(
            {
                "match_type": "unknown",
                "confidence": 0.0,
                "role": _serialize_role(persisted) if persisted else result["role"],
            }
        ),
        200,
    )
