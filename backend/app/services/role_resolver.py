import re
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import KeywordSkillMap, Role, RoleAlias, RoleSkill


def normalize_text(text: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower().strip())
    return re.sub(r"\s+", " ", cleaned)


def _to_title_case(text: str) -> str:
    words = [w for w in re.sub(r"\s+", " ", text.strip()).split(" ") if w]
    formatted: list[str] = []
    for word in words:
        if len(word) <= 2 and word.isalpha():
            formatted.append(word.upper())
        else:
            formatted.append(word[0].upper() + word[1:].lower())
    return " ".join(formatted)


def _token_overlap(a: str, b: str) -> float:
    tokens_a = {t for t in a.split(" ") if t}
    tokens_b = {t for t in b.split(" ") if t}
    if not tokens_a or not tokens_b:
        return 0.0
    intersection = len(tokens_a & tokens_b)
    union = len(tokens_a | tokens_b)
    return intersection / union


def _serialize_role(role: Role) -> dict[str, Any]:
    skills_payload = [
        {
            "skill_id": rs.skill_id,
            "skill_name": rs.skill.skill_name,
            "required_proficiency": rs.required_proficiency,
        }
        for rs in sorted(role.required_skills, key=lambda item: item.skill_id)
    ]
    return {
        "role_id": role.role_id,
        "role_name": role.role_name,
        "category": role.category,
        "is_custom": role.is_custom,
        "required_skills": skills_payload,
    }


def resolve_role(role_text: str, dry_run: bool = True) -> dict[str, Any]:
    normalized = normalize_text(role_text)
    if not normalized:
        return {
            "match_type": "unknown",
            "confidence": 0.0,
            "role": {
                "role_id": None,
                "role_name": "",
                "category": "Custom",
                "is_custom": True,
                "required_skills": [],
            },
        }

    roles = (
        db.session.scalars(
            select(Role).options(
                selectinload(Role.required_skills).selectinload(RoleSkill.skill),
                selectinload(Role.aliases),
            )
        )
        .unique()
        .all()
    )

    for role in roles:
        role_norm = role.normalized_name or normalize_text(role.role_name)
        if role_norm == normalized:
            return {
                "match_type": "exact",
                "confidence": 1.0,
                "role": _serialize_role(role),
            }

    alias_row = db.session.scalar(
        select(RoleAlias)
        .where(RoleAlias.alias_normalized == normalized)
        .options(
            selectinload(RoleAlias.role)
            .selectinload(Role.required_skills)
            .selectinload(RoleSkill.skill)
        )
    )
    if alias_row is not None:
        return {
            "match_type": "alias",
            "confidence": 0.95,
            "role": _serialize_role(alias_row.role),
        }

    best_role: Role | None = None
    best_score = 0.0
    for role in roles:
        candidates = [role.normalized_name or normalize_text(role.role_name)]
        candidates.extend(a.alias_normalized for a in role.aliases)
        for candidate in candidates:
            score = _token_overlap(normalized, candidate)
            if score > best_score:
                best_score = score
                best_role = role

    if best_role is not None and best_score >= 0.75:
        return {
            "match_type": "fuzzy",
            "confidence": round(best_score, 2),
            "role": _serialize_role(best_role),
        }

    keyword_rows = (
        db.session.scalars(
            select(KeywordSkillMap).options(selectinload(KeywordSkillMap.skill))
        )
        .all()
    )
    padded = f" {normalized} "
    tokens = set(normalized.split(" "))
    inferred_skills_map: dict[int, dict[str, Any]] = {}

    for row in keyword_rows:
        norm_kw = normalize_text(row.keyword)
        if not norm_kw:
            continue
        matched = (
            f" {norm_kw} " in padded
            if " " in norm_kw
            else (f" {norm_kw} " in padded or norm_kw in tokens)
        )
        if matched and row.skill_id not in inferred_skills_map:
            inferred_skills_map[row.skill_id] = {
                "skill_id": row.skill_id,
                "skill_name": row.skill.skill_name,
                "required_proficiency": "Intermediate",
            }

    inferred_skills = list(inferred_skills_map.values())
    title_name = _to_title_case(role_text)

    if len(inferred_skills) >= 2:
        role_id: int | None = None
        if not dry_run:
            new_role = Role(
                role_name=title_name,
                category="Custom",
                is_custom=True,
                normalized_name=normalized,
                source_text=role_text.strip(),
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

            for skill_item in inferred_skills:
                db.session.add(
                    RoleSkill(
                        role_id=new_role.role_id,
                        skill_id=skill_item["skill_id"],
                        required_proficiency=skill_item["required_proficiency"],
                    )
                )
            db.session.commit()
            role_id = new_role.role_id

        return {
            "match_type": "inferred",
            "confidence": 0.7,
            "role": {
                "role_id": role_id,
                "role_name": title_name,
                "category": "Custom",
                "is_custom": True,
                "required_skills": inferred_skills,
            },
        }

    return {
        "match_type": "unknown",
        "confidence": 0.0,
        "role": {
            "role_id": None,
            "role_name": title_name,
            "category": "Custom",
            "is_custom": True,
            "required_skills": [],
        },
    }
