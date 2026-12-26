import json
import os
import re
import urllib.error
import urllib.request
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import AiChatMessage, Course, Learner, Skill
from app.services.report import build_report
from app.services.resume_analyzer import get_latest_resume_analysis
from app.services.roadmap import get_roadmap

DEFAULT_PROMPTS = [
    "What should I learn next?",
    "Show my current skill gaps",
    "How many weeks will my roadmap take?",
    "How can I improve my resume?",
]


def _build_learner_context(learner: Learner) -> dict[str, Any]:
    latest_resume = get_latest_resume_analysis(learner.learner_id)
    if learner.target_role_id is None or learner.target_role is None:
        return {
            "name": learner.name,
            "target_role": None,
            "current_skills": [
                {
                    "skill_name": ls.skill.skill_name,
                    "proficiency": ls.proficiency,
                    "verified": ls.verified,
                }
                for ls in learner.skills
            ],
            "gaps": [],
            "roadmap": {
                "steps": [],
                "total_hours": 0,
                "estimated_weeks": 0,
                "skipped_completed_skills": [],
            },
            "enrollments": [],
            "progress_percent": 0.0,
            "latest_resume": latest_resume,
        }

    rep = build_report(learner)
    empty_rm = {
        "steps": [],
        "total_hours": 0,
        "estimated_weeks": 0,
        "skipped_completed_skills": [],
    }
    try:
        rm_result = get_roadmap(learner.learner_id)
        if isinstance(rm_result, tuple):
            rm_payload = rm_result[0]
            rm = rm_payload if isinstance(rm_payload, dict) else empty_rm
        elif isinstance(rm_result, dict):
            rm = rm_result
        else:
            rm = empty_rm
    except Exception:
        rm = empty_rm

    return {
        "name": learner.name,
        "target_role": rep["learner"]["target_role"],
        "current_skills": rep["current_skills"],
        "gaps": rep["gaps"],
        "roadmap": rm,
        "enrollments": rep["enrollments"],
        "progress_percent": rep["progress_percent"],
        "latest_resume": latest_resume,
    }


def _try_external_llm(message: str, context: dict[str, Any]) -> str | None:
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not openai_key and not gemini_key:
        return None

    compact_context = {
        "name": context["name"],
        "target_role": context["target_role"],
        "gaps": context["gaps"],
        "progress_percent": context["progress_percent"],
        "total_hours": context["roadmap"].get("total_hours", 0),
        "estimated_weeks": context["roadmap"].get("estimated_weeks", 0),
        "next_steps": context["roadmap"].get("steps", [])[:3],
    }
    system_prompt = (
        "You are Smart LMS AI Career Coach. Answer concisely and ground every "
        "recommendation ONLY in this learner context: "
        + json.dumps(compact_context)
    )

    try:
        if openai_key:
            req = urllib.request.Request(
                "https://api.openai.com/v1/chat/completions",
                data=json.dumps(
                    {
                        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": message},
                        ],
                        "max_tokens": 300,
                        "temperature": 0.3,
                    }
                ).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {openai_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            text = (
                body.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
                .strip()
            )
            return text or None

        if gemini_key:
            model = os.getenv("GEMINI_MODEL", "gemini-1.5-flash")
            url = (
                f"https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model}:generateContent?key={gemini_key}"
            )
            req = urllib.request.Request(
                url,
                data=json.dumps(
                    {
                        "contents": [
                            {
                                "parts": [
                                    {"text": f"{system_prompt}\n\nUser: {message}"}
                                ]
                            }
                        ]
                    }
                ).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=8) as resp:
                body = json.loads(resp.read().decode("utf-8"))
            parts = (
                body.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])
            )
            text = str(parts[0].get("text", "")).strip() if parts else ""
            return text or None
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError, OSError):
        return None
    return None


def _find_mentioned_skill(text_lower: str) -> Skill | None:
    skills = list(db.session.scalars(select(Skill).order_by(Skill.skill_id)).all())
    skills.sort(key=lambda s: -len(s.skill_name))
    for skill in skills:
        pattern = re.compile(
            rf"(?<![A-Za-z0-9_]){re.escape(skill.skill_name.lower())}(?![A-Za-z0-9_])"
        )
        if pattern.search(text_lower):
            return skill
    return None


def _courses_for_skill_id(skill_id: int, limit: int = 3) -> list[Course]:
    return list(
        db.session.scalars(
            select(Course)
            .where(
                Course.skill_id == skill_id,
                Course.approval_status == "approved",
                Course.is_visible.is_(True),
            )
            .options(selectinload(Course.skill))
            .order_by(Course.duration_hours, Course.course_id)
            .limit(limit)
        ).all()
    )


def generate_reply(message: str, context: dict[str, Any]) -> dict[str, Any]:
    external = _try_external_llm(message, context)
    if external:
        return {"reply": external, "suggested_prompts": DEFAULT_PROMPTS[:3]}

    q = message.strip().lower()
    name = context["name"]
    role = context["target_role"]
    gaps: list[dict[str, Any]] = context["gaps"]
    roadmap: dict[str, Any] = context["roadmap"]
    steps: list[dict[str, Any]] = roadmap.get("steps", [])
    enrollments: list[dict[str, Any]] = context["enrollments"]
    progress: float = context["progress_percent"]
    latest_resume: dict[str, Any] | None = context["latest_resume"]

    if re.search(r"\b(hi|hello|hey|help|start|what can you do)\b", q):
        role_note = (
            f"You are currently targeting **{role}** with {len(gaps)} open gap(s)."
            if role
            else "You have not chosen a target role yet — select one on Profile to unlock gap analysis and roadmaps."
        )
        return {
            "reply": (
                f"Hi {name}! I am your Smart LMS AI Career Coach. {role_note} "
                "Ask me about your gaps, what to learn next, roadmap timeline, progress, career fit, or resume tips."
            ),
            "suggested_prompts": DEFAULT_PROMPTS,
        }

    if re.search(r"\b(gap|gaps|missing|need to improve|weak)\b", q):
        if not role:
            return {
                "reply": "Select a target role on your Profile page first so I can compute your exact skill gaps.",
                "suggested_prompts": ["How can I improve my resume?", "What roles fit me best?"],
            }
        if not gaps:
            return {
                "reply": f"Great job, {name}! You have no open skill gaps for **{role}**.",
                "suggested_prompts": ["How is my progress?", "How can I improve my resume?"],
            }
        lines = [
            f"- **{g['skill_name']}**: current `{g['current_proficiency'] or 'None'}` → required `{g['required_proficiency']}`"
            for g in gaps
        ]
        return {
            "reply": f"Here are your {len(gaps)} open gap(s) for **{role}**:\n" + "\n".join(lines),
            "suggested_prompts": [
                "What should I learn next?",
                "How many weeks will my roadmap take?",
            ],
        }

    if re.search(r"\b(time|week|weeks|hour|hours|how long|duration)\b", q):
        if not role:
            return {
                "reply": "Pick a target role on Profile to estimate total study hours and weeks.",
                "suggested_prompts": ["What roles fit me best?", "How can I improve my resume?"],
            }
        hours = roadmap.get("total_hours", 0)
        weeks = roadmap.get("estimated_weeks", 0)
        return {
            "reply": (
                f"Your remaining **{role}** roadmap totals **{hours} hrs** — "
                f"about **{weeks} week(s)** at a steady pace of 5 hrs/week across {len(steps)} step(s)."
            ),
            "suggested_prompts": ["What should I learn next?", "How is my progress?"],
        }

    if re.search(r"\b(next|roadmap|recommend|what should i learn|path|plan)\b", q):
        if not role:
            return {
                "reply": "Choose a target role on Profile first and I will build your prerequisite-ordered roadmap.",
                "suggested_prompts": ["What roles fit me best?", "How can I improve my resume?"],
            }
        incomplete = [s for s in steps if s.get("status") != "Completed"]
        if not incomplete:
            return {
                "reply": (
                    f"Congratulations, {name}! You have completed all required skills for **{role}**. "
                    "Explore Additional / Elective courses in Recommendations to keep expanding your profile."
                ),
                "suggested_prompts": ["How is my progress?", "How can I improve my resume?"],
            }
        nxt = incomplete[0]
        return {
            "reply": (
                f"Your next step for **{role}** is **{nxt['skill_name']}**: "
                f"take **'{nxt['title']}'** ({nxt['level']}, {nxt['duration_hours']} hrs). "
                f"Status: `{nxt['status']}`. {nxt['reason']}."
            ),
            "suggested_prompts": [
                "How many weeks will my roadmap take?",
                "Show my current skill gaps",
            ],
        }

    if re.search(r"\b(progress|report|score|status|completed|done)\b", q):
        completed_count = sum(1 for e in enrollments if e.get("status") == "Completed")
        in_progress_count = sum(1 for e in enrollments if e.get("status") == "In Progress")
        return {
            "reply": (
                f"Your current gap-closure progress is **{progress}%** "
                f"({completed_count} completed, {in_progress_count} in progress out of {len(enrollments)} enrollment(s)). "
                f"Open gaps remaining: **{len(gaps)}**."
            ),
            "suggested_prompts": ["What should I learn next?", "Show my current skill gaps"],
        }

    if re.search(r"\b(role|career|fit|best fit|switch|transition)\b", q):
        if latest_resume and latest_resume.get("best_fit_roles"):
            top_lines = [
                f"- **{r['role_name']}** ({r['match_percent']}% match)"
                for r in latest_resume["best_fit_roles"][:3]
            ]
            return {
                "reply": "Based on your latest resume analysis, your top best-fit roles are:\n"
                + "\n".join(top_lines),
                "suggested_prompts": [
                    "How can I improve my resume?",
                    "Show my current skill gaps",
                ],
            }
        current_role_msg = (
            f"Your active target role is **{role}** ({progress}% progress). "
            if role
            else "You don't have a target role yet. "
        )
        return {
            "reply": current_role_msg
            + "Upload or paste your resume in the **Resume Analyzer** tab to get personalized top 3 best-fit role matches!",
            "suggested_prompts": ["How can I improve my resume?", "What should I learn next?"],
        }

    if re.search(r"\b(resume|cv|ats|portfolio)\b", q):
        if latest_resume:
            tips = latest_resume.get("suggestions", [])[:3]
            tip_text = "\n".join(f"- {t}" for t in tips) if tips else "Re-run the analyzer after adding new projects."
            return {
                "reply": (
                    f"Your latest resume scored **{latest_resume['match_score']}/100** "
                    f"with **{latest_resume['extracted_count']}** detected skill(s).\nTop tips:\n{tip_text}"
                ),
                "suggested_prompts": ["What roles fit me best?", "What should I learn next?"],
            }
        gap_hint = (
            f" Make sure to highlight projects covering {', '.join(g['skill_name'] for g in gaps[:3])}."
            if gaps
            else ""
        )
        return {
            "reply": (
                "No resume analysis saved yet. Open the **Resume Analyzer** tab to upload a PDF or paste text "
                "for skill extraction, match scoring, and tailored course suggestions."
                + gap_hint
            ),
            "suggested_prompts": ["Show my current skill gaps", "What should I learn next?"],
        }

    mentioned = _find_mentioned_skill(q)
    if mentioned is not None:
        gap_match = next((g for g in gaps if g["skill_id"] == mentioned.skill_id), None)
        courses = _courses_for_skill_id(mentioned.skill_id, limit=2)
        course_text = (
            " Recommended course(s): "
            + ", ".join(f"**'{c.title}'** ({c.level}, {c.duration_hours} hrs)" for c in courses)
            + "."
            if courses
            else ""
        )
        if re.search(r"\b(why|explain|important|reason)\b", q) and gap_match:
            return {
                "reply": (
                    f"**{mentioned.skill_name}** is required at `{gap_match['required_proficiency']}` for **{role}**, "
                    f"and your current level is `{gap_match['current_proficiency'] or 'None'}`.{course_text}"
                ),
                "suggested_prompts": ["What should I learn next?", "Show my current skill gaps"],
            }
        return {
            "reply": f"**{mentioned.skill_name}** ({mentioned.category or 'Core skill'}).{course_text}",
            "suggested_prompts": ["Show my current skill gaps", "What should I learn next?"],
        }

    next_hint = (
        f"Next step: **'{steps[0]['title']}'** ({steps[0]['duration_hours']} hrs)."
        if steps
        else "Run a resume analysis or check Recommendations to plan your next milestone."
    )
    top_gap = gaps[0]["skill_name"] if gaps else None
    gap_summary = (
        f"Your top open gap is **{top_gap}**." if top_gap else "You currently have no open gaps."
    )
    return {
        "reply": (
            f"Here's your snapshot for **{role or 'No role selected'}** ({progress}% progress): "
            f"{gap_summary} {next_hint}"
        ),
        "suggested_prompts": [
            "What should I learn next?",
            "How can I improve my resume?",
        ],
    }


def chat_with_coach(learner: Learner, message: str) -> dict[str, Any]:
    context = _build_learner_context(learner)
    result = generate_reply(message, context)

    db.session.add(
        AiChatMessage(
            learner_id=learner.learner_id,
            role="user",
            content=message,
        )
    )
    db.session.add(
        AiChatMessage(
            learner_id=learner.learner_id,
            role="assistant",
            content=result["reply"],
        )
    )
    db.session.commit()
    return result


def get_chat_history(learner_id: int, limit: int = 50) -> list[dict[str, Any]]:
    bounded = max(1, min(limit, 200))
    rows = list(
        db.session.scalars(
            select(AiChatMessage)
            .where(AiChatMessage.learner_id == learner_id)
            .order_by(AiChatMessage.id.desc())
            .limit(bounded)
        ).all()
    )
    rows.reverse()
    return [
        {
            "id": r.id,
            "role": r.role,
            "content": r.content,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


def clear_chat_history(learner_id: int) -> int:
    result = db.session.execute(
        delete(AiChatMessage).where(AiChatMessage.learner_id == learner_id)
    )
    db.session.commit()
    return int(result.rowcount or 0)
