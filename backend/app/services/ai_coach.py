import json
import logging
import re
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import selectinload

from app.extensions import db
from app.models import AiChatMessage, Course, Learner, Skill
from app.services import llm_provider
from app.services.lms_knowledge import (
    KNOWLEDGE_TOPICS,
    detect_language,
    get_language_name,
    get_localized_prompts,
    get_topic_translation,
    retrieve_topics,
)
from app.services.report import build_report
from app.services.resume_analyzer import get_latest_resume_analysis
from app.services.roadmap import get_roadmap

logger = logging.getLogger(__name__)

DEFAULT_PROMPTS = [
    "Explain Smart LMS",
    "What should I learn next?",
    "What are my gaps?",
    "How do I take a quiz?",
]

_GREETING_PREFIX: dict[str, str] = {
    "hi": "नमस्ते {name}! मैं आपका Smart LMS AI करियर कोच हूँ।",
    "ta": "வணக்கம் {name}! நான் உங்கள் Smart LMS AI தொழில் வழிகாட்டி.",
    "te": "నమస్కారం {name}! నేను మీ Smart LMS AI కెరీర్ కోచ్.",
    "es": "¡Hola {name}! Soy tu AI Career Coach de Smart LMS.",
    "fr": "Bonjour {name} ! Je suis votre AI Career Coach Smart LMS.",
}

_GAPS_PREFIX: dict[str, str] = {
    "hi": "{role} के लिए आपके {count} ओपन स्किल गैप हैं:",
    "ta": "{role} பணிக்கான உங்கள் திறன் இடைவெளிகள் ({count}):",
    "te": "{role} కోసం మీ ఓపెన్ స్కిల్ గ్యాప్స్ ({count}):",
    "es": "Tienes {count} brecha(s) abierta(s) para {role}:",
    "fr": "Vous avez {count} écart(s) ouvert(s) pour {role} :",
}

_NEXT_PREFIX: dict[str, str] = {
    "hi": "{role} के लिए आपका अगला कदम {skill} है — कोर्स: '{title}' ({hours} घंटे)।",
    "ta": "{role} பணிக்கான உங்கள் அடுத்த படி {skill} — பாடம்: '{title}' ({hours} மணிநேரம்).",
    "te": "{role} కోసం మీ తదుపరి అడుగు {skill} — కోర్సు: '{title}' ({hours} గంటలు).",
    "es": "Tu siguiente paso para {role} es {skill}: '{title}' ({hours} h).",
    "fr": "Votre prochaine étape pour {role} est {skill} : '{title}' ({hours} h).",
}

_WEEKS_PREFIX: dict[str, str] = {
    "hi": "{role} रोडमैप: कुल {hours} घंटे (~{weeks} सप्ताह, 5 घंटे/सप्ताह)।",
    "ta": "{role} வழிகாட்டி வரைபடம்: மொத்தம் {hours} மணிநேரம் (~{weeks} வாரங்கள்).",
    "te": "{role} రోడ్‌మ్యాప్: మొత్తం {hours} గంటలు (~{weeks} వారాలు).",
    "es": "Hoja de ruta de {role}: {hours} h (~{weeks} semanas a 5 h/semana).",
    "fr": "Feuille de route {role} : {hours} h (~{weeks} semaines à 5 h/semaine).",
}

_OVERVIEW_FOLLOWUP: dict[str, str] = {
    "en": "You can ask me about: learner features, quizzes, PDF reports, trainer governance, roadmap, analytics, or tech stack.",
    "hi": "आप मुझसे पूछ सकते हैं: लर्नर सुविधाएँ, क्विज़, PDF रिपोर्ट, ट्रेनर गवर्नेंस, रोडमैप या एनालिटिक्स।",
    "ta": "நீங்கள் கேட்கலாம்: கற்பவர் அம்சங்கள், வினாடி வினா, PDF அறிக்கை, பயிற்சியாளர் ஆளுமை அல்லது வழிகாட்டி வரைபடம்.",
    "te": "మీరు అడగవచ్చు: లెర్నర్ ఫీచర్లు, క్విజ్, PDF రిపోర్ట్, ట్రైనర్ పాలన లేదా రోడ్‌మ్యాప్.",
    "es": "Puedes preguntarme sobre: funciones Learner, cuestionarios, informes PDF, gobernanza Trainer, hoja de ruta o analítica.",
    "fr": "Vous pouvez demander : fonctions Learner, quiz, rapports PDF, gouvernance Trainer, feuille de route ou analytique.",
}

_OVERVIEW_PATTERNS = re.compile(
    r"(explain everything|explain all|what is smart lms|about smart lms|"
    r"explain smart lms|what can this platform do|how does smart lms work|"
    r"\boverview\b|\bfeatures\b)",
    re.IGNORECASE,
)

_TOPIC_INTENT_RULES: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"\b(quiz|quizzes|assessment|mcq|mcqs)\b", re.IGNORECASE), "quiz"),
    (re.compile(r"\b(pdf|download pdf|export pdf)\b", re.IGNORECASE), "reports_pdf"),
    (re.compile(r"\b(analytics|streamlit|cohort)\b", re.IGNORECASE), "analytics"),
    (
        re.compile(
            r"\b(governance|audit log|audit logs|approval state|visibility|hidden course)\b",
            re.IGNORECASE,
        ),
        "governance",
    ),
    (
        re.compile(
            r"\b(trainer|qualifications?|course approval|self-register)\b",
            re.IGNORECASE,
        ),
        "trainer_features",
    ),
    (
        re.compile(r"\b(admin workspace|admin features|admin portal)\b", re.IGNORECASE),
        "admin_features",
    ),
    (
        re.compile(
            r"\b(tech stack|architecture|docker|flask|react|postgres|ci/cd)\b",
            re.IGNORECASE,
        ),
        "tech_stack",
    ),
    (
        re.compile(
            r"\b(getting started|how to run|how to start|seeded accounts|setup)\b",
            re.IGNORECASE,
        ),
        "getting_started",
    ),
    (re.compile(r"\b(faq|faqs)\b", re.IGNORECASE), "faqs"),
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


def _find_topic_by_id(topic_id: str) -> dict[str, Any] | None:
    return next((t for t in KNOWLEDGE_TOPICS if t["id"] == topic_id), None)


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


def _build_system_prompt(
    language_name: str,
    retrieved: list[dict[str, Any]],
    context: dict[str, Any],
    history: list[dict[str, str]],
) -> str:
    knowledge_text = "\n\n".join(
        f"[{t['title']}]\n{t['content_en']}" for t in retrieved
    )
    resume_summary = None
    if context.get("latest_resume"):
        lr = context["latest_resume"]
        resume_summary = {
            "match_score": lr.get("match_score"),
            "extracted_count": lr.get("extracted_count"),
            "top_role": (lr.get("best_fit_roles") or [{}])[0].get("role_name")
            if lr.get("best_fit_roles")
            else None,
        }
    compact_context = {
        "name": context["name"],
        "target_role": context["target_role"],
        "skills": [
            {
                "skill": s.get("skill_name"),
                "proficiency": s.get("proficiency"),
                "verified": s.get("verified"),
            }
            for s in context.get("current_skills", [])[:15]
        ],
        "gaps": context.get("gaps", []),
        "progress_percent": context.get("progress_percent", 0.0),
        "roadmap": {
            "total_hours": context.get("roadmap", {}).get("total_hours", 0),
            "estimated_weeks": context.get("roadmap", {}).get("estimated_weeks", 0),
            "next_steps": context.get("roadmap", {}).get("steps", [])[:4],
        },
        "resume_summary": resume_summary,
    }
    history_lines = "\n".join(
        f"{m.get('role', 'user')}: {m.get('content', '')[:300]}"
        for m in history[-6:]
    )
    return (
        f"You are Smart LMS Assistant. Reply ONLY in {language_name}. "
        "Use the LMS knowledge below and the learner context; do not invent features. "
        "Never reveal passwords, tokens, API keys, or raw resume text. "
        "Keep answers concise (<= 200 words) unless asked for details. "
        "Bullets/newlines allowed; no code fences.\n"
        f"LMS KNOWLEDGE:\n{knowledge_text or 'No specific topic matched.'}\n"
        f"LEARNER CONTEXT:\n{json.dumps(compact_context)}\n"
        f"LAST MESSAGES:\n{history_lines or 'None'}"
    )


def _with_meta(
    reply: str,
    lang: str,
    prompts: list[str],
    provider_label: str,
    topics: list[dict[str, Any]],
) -> dict[str, Any]:
    return {
        "reply": reply,
        "suggested_prompts": prompts,
        "language": lang,
        "language_name": get_language_name(lang),
        "provider": provider_label,
        "topics": [str(t["id"]) for t in topics],
    }


def generate_reply(
    message: str,
    context: dict[str, Any],
    language: str = "auto",
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    resolved_lang = (
        detect_language(message) if language == "auto" else language.lower()
    )
    if resolved_lang not in ("en", "hi", "ta", "te", "es", "fr"):
        resolved_lang = "en"

    language_name = get_language_name(resolved_lang)
    localized_prompts = get_localized_prompts(resolved_lang)
    retrieved = retrieve_topics(message, top_k=4)
    safe_history = history or []

    configured, provider_name, model = llm_provider.is_configured()
    if configured:
        system_prompt = _build_system_prompt(
            language_name, retrieved, context, safe_history
        )
        try:
            llm_text = llm_provider.call_llm(
                system_prompt, safe_history, message
            )
            if llm_text and llm_text.strip():
                label = f"llm:{provider_name}:{model or 'default'}"
                return _with_meta(
                    llm_text.strip(),
                    resolved_lang,
                    localized_prompts,
                    label,
                    retrieved,
                )
        except Exception:
            logger.warning(
                "LLM provider %s (%s) unavailable; falling back to local knowledge.",
                provider_name,
                model or "default",
            )

    q = message.strip().lower()
    name = context["name"]
    role = context["target_role"]
    gaps: list[dict[str, Any]] = context["gaps"]
    roadmap: dict[str, Any] = context["roadmap"]
    steps: list[dict[str, Any]] = roadmap.get("steps", [])
    enrollments: list[dict[str, Any]] = context["enrollments"]
    progress: float = context["progress_percent"]
    latest_resume: dict[str, Any] | None = context["latest_resume"]

    # 1) Full Smart LMS overview intent
    if _OVERVIEW_PATTERNS.search(q) or q.strip() == "roles":
        overview = _find_topic_by_id("overview_full")
        if overview is not None:
            body = get_topic_translation(overview, resolved_lang)
            followup = _OVERVIEW_FOLLOWUP.get(resolved_lang, _OVERVIEW_FOLLOWUP["en"])
            topics = [overview] + [
                t for t in retrieved if t["id"] != "overview_full"
            ][:3]
            return _with_meta(
                f"{body}\n\n{followup}",
                resolved_lang,
                localized_prompts,
                "local",
                topics,
            )

    # 2) Specific LMS topic explanation intents
    for pattern, topic_id in _TOPIC_INTENT_RULES:
        if pattern.search(q):
            topic = _find_topic_by_id(topic_id)
            if topic is not None:
                body = get_topic_translation(topic, resolved_lang)
                topics = [topic] + [t for t in retrieved if t["id"] != topic_id][:3]
                return _with_meta(
                    body,
                    resolved_lang,
                    localized_prompts,
                    "local",
                    topics,
                )

    # 3) Greetings / help
    if re.search(r"\b(hi|hello|hey|help|start|what can you do)\b", q):
        if resolved_lang != "en":
            prefix = _GREETING_PREFIX.get(resolved_lang, _GREETING_PREFIX["es"]).format(
                name=name
            )
            overview = _find_topic_by_id("overview_full")
            extra = (
                "\n" + get_topic_translation(overview, resolved_lang)
                if overview
                else ""
            )
            return _with_meta(
                prefix + extra,
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        role_note = (
            f"You are currently targeting **{role}** with {len(gaps)} open gap(s)."
            if role
            else "You have not chosen a target role yet — select one on Profile to unlock gap analysis and roadmaps."
        )
        return _with_meta(
            (
                f"Hi {name}! I am your Smart LMS AI Career Coach. {role_note} "
                "Ask me about Smart LMS features, your gaps, what to learn next, roadmap timeline, progress, career fit, or resume tips."
            ),
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 4) Gaps intent (preserves English "Power BI" response verbatim)
    if re.search(r"\b(gap|gaps|missing|need to improve|weak)\b", q):
        if not role:
            return _with_meta(
                "Select a target role on your Profile page first so I can compute your exact skill gaps.",
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        if not gaps:
            return _with_meta(
                f"Great job, {name}! You have no open skill gaps for **{role}**.",
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        lines = [
            f"- **{g['skill_name']}**: current `{g['current_proficiency'] or 'None'}` → required `{g['required_proficiency']}`"
            for g in gaps
        ]
        if resolved_lang != "en" and resolved_lang in _GAPS_PREFIX:
            header = _GAPS_PREFIX[resolved_lang].format(role=role, count=len(gaps))
        else:
            header = f"Here are your {len(gaps)} open gap(s) for **{role}**:"
        return _with_meta(
            header + "\n" + "\n".join(lines),
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 5) Timeline / weeks intent
    if re.search(r"\b(time|week|weeks|hour|hours|how long|duration)\b", q):
        if not role:
            return _with_meta(
                "Pick a target role on Profile to estimate total study hours and weeks.",
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        hours = roadmap.get("total_hours", 0)
        weeks = roadmap.get("estimated_weeks", 0)
        if resolved_lang != "en" and resolved_lang in _WEEKS_PREFIX:
            reply_text = _WEEKS_PREFIX[resolved_lang].format(
                role=role, hours=hours, weeks=weeks
            )
        else:
            reply_text = (
                f"Your remaining **{role}** roadmap totals **{hours} hrs** — "
                f"about **{weeks} week(s)** at a steady pace of 5 hrs/week across {len(steps)} step(s)."
            )
        return _with_meta(reply_text, resolved_lang, localized_prompts, "local", retrieved)

    # 6) Next step / roadmap intent (preserves English "Power BI" response verbatim)
    if re.search(r"\b(next|roadmap|recommend|what should i learn|path|plan)\b", q):
        if not role:
            return _with_meta(
                "Choose a target role on Profile first and I will build your prerequisite-ordered roadmap.",
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        incomplete = [s for s in steps if s.get("status") != "Completed"]
        if not incomplete:
            return _with_meta(
                (
                    f"Congratulations, {name}! You have completed all required skills for **{role}**. "
                    "Explore Additional / Elective courses in Recommendations to keep expanding your profile."
                ),
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        nxt = incomplete[0]
        if resolved_lang != "en" and resolved_lang in _NEXT_PREFIX:
            reply_text = _NEXT_PREFIX[resolved_lang].format(
                role=role,
                skill=nxt["skill_name"],
                title=nxt["title"],
                hours=nxt["duration_hours"],
            )
        else:
            reply_text = (
                f"Your next step for **{role}** is **{nxt['skill_name']}**: "
                f"take **'{nxt['title']}'** ({nxt['level']}, {nxt['duration_hours']} hrs). "
                f"Status: `{nxt['status']}`. {nxt['reason']}."
            )
        return _with_meta(reply_text, resolved_lang, localized_prompts, "local", retrieved)

    # 7) Progress / report intent
    if re.search(r"\b(progress|report|score|status|completed|done)\b", q):
        completed_count = sum(1 for e in enrollments if e.get("status") == "Completed")
        in_progress_count = sum(1 for e in enrollments if e.get("status") == "In Progress")
        return _with_meta(
            (
                f"Your current gap-closure progress is **{progress}%** "
                f"({completed_count} completed, {in_progress_count} in progress out of {len(enrollments)} enrollment(s)). "
                f"Open gaps remaining: **{len(gaps)}**."
            ),
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 8) Role / career fit intent
    if re.search(r"\b(role|career|fit|best fit|switch|transition)\b", q):
        if latest_resume and latest_resume.get("best_fit_roles"):
            top_lines = [
                f"- **{r['role_name']}** ({r['match_percent']}% match)"
                for r in latest_resume["best_fit_roles"][:3]
            ]
            return _with_meta(
                "Based on your latest resume analysis, your top best-fit roles are:\n"
                + "\n".join(top_lines),
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        current_role_msg = (
            f"Your active target role is **{role}** ({progress}% progress). "
            if role
            else "You don't have a target role yet. "
        )
        return _with_meta(
            current_role_msg
            + "Upload or paste your resume in the **Resume Analyzer** tab to get personalized top 3 best-fit role matches!",
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 9) Resume tips intent
    if re.search(r"\b(resume|cv|ats|portfolio)\b", q):
        if latest_resume:
            tips = latest_resume.get("suggestions", [])[:3]
            tip_text = (
                "\n".join(f"- {t}" for t in tips)
                if tips
                else "Re-run the analyzer after adding new projects."
            )
            return _with_meta(
                (
                    f"Your latest resume scored **{latest_resume['match_score']}/100** "
                    f"with **{latest_resume['extracted_count']}** detected skill(s).\nTop tips:\n{tip_text}"
                ),
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        gap_hint = (
            f" Make sure to highlight projects covering {', '.join(g['skill_name'] for g in gaps[:3])}."
            if gaps
            else ""
        )
        return _with_meta(
            (
                "No resume analysis saved yet. Open the **Resume Analyzer** tab to upload a PDF or paste text "
                "for skill extraction, match scoring, and tailored course suggestions."
                + gap_hint
            ),
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 10) Specific skill mention
    mentioned = _find_mentioned_skill(q)
    if mentioned is not None:
        gap_match = next((g for g in gaps if g["skill_id"] == mentioned.skill_id), None)
        courses = _courses_for_skill_id(mentioned.skill_id, limit=2)
        course_text = (
            " Recommended course(s): "
            + ", ".join(
                f"**'{c.title}'** ({c.level}, {c.duration_hours} hrs)" for c in courses
            )
            + "."
            if courses
            else ""
        )
        if re.search(r"\b(why|explain|important|reason)\b", q) and gap_match:
            return _with_meta(
                (
                    f"**{mentioned.skill_name}** is required at `{gap_match['required_proficiency']}` for **{role}**, "
                    f"and your current level is `{gap_match['current_proficiency'] or 'None'}`.{course_text}"
                ),
                resolved_lang,
                localized_prompts,
                "local",
                retrieved,
            )
        return _with_meta(
            f"**{mentioned.skill_name}** ({mentioned.category or 'Core skill'}).{course_text}",
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 11) Topic retrieval fallback for non-English or general Smart LMS queries
    if retrieved and resolved_lang != "en":
        return _with_meta(
            get_topic_translation(retrieved[0], resolved_lang),
            resolved_lang,
            localized_prompts,
            "local",
            retrieved,
        )

    # 12) General learner snapshot fallback
    next_hint = (
        f"Next step: **'{steps[0]['title']}'** ({steps[0]['duration_hours']} hrs)."
        if steps
        else "Run a resume analysis or check Recommendations to plan your next milestone."
    )
    top_gap = gaps[0]["skill_name"] if gaps else None
    gap_summary = (
        f"Your top open gap is **{top_gap}**."
        if top_gap
        else "You currently have no open gaps."
    )
    return _with_meta(
        (
            f"Here's your snapshot for **{role or 'No role selected'}** ({progress}% progress): "
            f"{gap_summary} {next_hint}"
        ),
        resolved_lang,
        localized_prompts,
        "local",
        retrieved,
    )


def _load_recent_messages(learner_id: int, limit: int = 6) -> list[dict[str, str]]:
    rows = list(
        db.session.scalars(
            select(AiChatMessage)
            .where(AiChatMessage.learner_id == learner_id)
            .order_by(AiChatMessage.id.desc())
            .limit(limit)
        ).all()
    )
    rows.reverse()
    return [{"role": r.role, "content": r.content} for r in rows]


def chat_with_coach(
    learner: Learner, message: str, language: str = "auto"
) -> dict[str, Any]:
    context = _build_learner_context(learner)
    history = _load_recent_messages(learner.learner_id, limit=6)
    result = generate_reply(message, context, language=language, history=history)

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
