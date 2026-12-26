import io
import json
import os
import re
from typing import Any

from pypdf import PdfReader
from pypdf.errors import PdfReadError
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from werkzeug.datastructures import FileStorage

from app.extensions import db
from app.models import Course, Learner, ResumeAnalysis, Role, RoleSkill, Skill
from app.services.gap_analyzer import PROFICIENCY_RANK

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
MAX_PDF_PAGES = 15
ALLOWED_TEXT_EXTENSIONS = {".txt", ".md", ".csv", ""}

SKILL_ALIASES: dict[str, list[str]] = {
    "Python": ["py", "python3"],
    "SQL": ["postgres", "postgresql", "mysql", "plsql", "pl/sql", "t-sql", "sqlite"],
    "PostgreSQL": ["postgres", "psql"],
    "Power BI": ["powerbi", "ms power bi", "microsoft power bi"],
    "Machine Learning": ["ml", "scikit-learn", "sklearn"],
    "Deep Learning": ["dl", "neural networks"],
    "NLP": ["natural language processing", "text mining"],
    "Computer Vision": ["cv", "opencv"],
    "JavaScript": ["js", "ecmascript", "es6"],
    "TypeScript": ["ts"],
    "React": ["reactjs", "react.js"],
    "Node.js": ["node", "nodejs"],
    "C++": ["cpp"],
    "Go": ["golang", "go programming"],
    "REST APIs": ["rest api", "restful", "restful api"],
    "AWS": ["amazon web services"],
    "GCP": ["google cloud", "google cloud platform"],
    "Azure": ["microsoft azure"],
    "Docker": ["containerization", "dockerfile"],
    "Kubernetes": ["k8s"],
    "CI/CD": ["cicd", "github actions", "jenkins", "gitlab ci"],
    "HTML": ["html5"],
    "CSS": ["css3", "tailwind", "tailwindcss"],
    "Statistics": ["stats", "statistical analysis", "hypothesis testing"],
    "R Programming": ["r language", "rstudio"],
    "Data Visualization": ["data viz", "matplotlib", "seaborn", "plotly"],
    "ETL Pipelines": ["etl", "elt", "airflow"],
    "Apache Spark": ["pyspark", "spark"],
    "Excel": ["ms excel", "microsoft excel", "pivot tables"],
    "A/B Testing": ["ab testing", "split testing", "experimentation"],
    "PyTorch": ["torch"],
    "TensorFlow": ["tf", "keras"],
    "MongoDB": ["mongo", "nosql"],
    "UI Design": ["ui", "user interface design"],
    "UX Research": ["ux", "user research", "usability testing"],
    "Network Security": ["netsec", "firewall"],
    "Penetration Testing": ["pentesting", "pentest", "ethical hacking"],
    "Incident Response": ["ir", "soc response"],
}

ADVANCED_CUES = re.compile(
    r"\b(expert|advanced|senior|lead|principal|architect|mastered|extensive)\b",
    re.IGNORECASE,
)
INTERMEDIATE_CUES = re.compile(
    r"\b(intermediate|mid-level|mid level|proficient|solid|built|developed|implemented|project|projects|production)\b",
    re.IGNORECASE,
)
BEGINNER_CUES = re.compile(
    r"\b(beginner|basic|familiar|learning|introductory|exposure|coursework|fundamentals)\b",
    re.IGNORECASE,
)
YEARS_PATTERN = re.compile(r"\b(\d{1,2})\+?\s*(?:years?|yrs?)\b", re.IGNORECASE)


class ResumeAnalyzerError(Exception):
    def __init__(self, code: str, message: str, status: int) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status = status


def extract_text_from_upload(file_storage: FileStorage) -> tuple[str, str | None]:
    raw_filename = (file_storage.filename or "").strip()
    safe_filename = os.path.basename(raw_filename)[:255] if raw_filename else None
    _, ext = os.path.splitext(safe_filename or "")
    ext = ext.lower()

    data = file_storage.read(MAX_UPLOAD_BYTES + 1)
    if len(data) == 0:
        raise ResumeAnalyzerError("BAD_REQUEST", "Uploaded file is empty.", 400)
    if len(data) > MAX_UPLOAD_BYTES:
        raise ResumeAnalyzerError(
            "BAD_REQUEST", "Uploaded file exceeds the 2 MB limit.", 400
        )

    if ext == ".pdf":
        try:
            reader = PdfReader(io.BytesIO(data))
            if reader.is_encrypted:
                raise ResumeAnalyzerError(
                    "BAD_REQUEST",
                    "Encrypted PDF files are not supported. Upload an unlocked PDF or text.",
                    400,
                )
            if len(reader.pages) > MAX_PDF_PAGES:
                raise ResumeAnalyzerError(
                    "BAD_REQUEST",
                    f"PDF exceeds the {MAX_PDF_PAGES}-page limit.",
                    400,
                )
            chunks: list[str] = []
            for page in reader.pages:
                extracted = page.extract_text() or ""
                if extracted.strip():
                    chunks.append(extracted)
            text = "\n".join(chunks).strip()
        except ResumeAnalyzerError:
            raise
        except (PdfReadError, ValueError, Exception) as exc:
            raise ResumeAnalyzerError(
                "BAD_REQUEST",
                "Could not read PDF file. Ensure it is a valid, uncorrupted PDF.",
                400,
            ) from exc
    elif ext in ALLOWED_TEXT_EXTENSIONS:
        text = data.decode("utf-8", errors="ignore").strip()
    else:
        raise ResumeAnalyzerError(
            "BAD_REQUEST",
            "Unsupported file type. Upload a PDF, TXT, MD, or CSV file.",
            400,
        )

    if len(text) < 40:
        raise ResumeAnalyzerError(
            "BAD_REQUEST",
            "Extracted resume text is too short (minimum 40 characters).",
            400,
        )
    return text, safe_filename


def _compile_term_pattern(term: str, case_sensitive: bool = False) -> re.Pattern[str]:
    escaped = re.escape(term)
    flags = 0 if case_sensitive else re.IGNORECASE
    return re.compile(rf"(?<![A-Za-z0-9_]){escaped}(?![A-Za-z0-9_])", flags)


def _extract_window(text: str, start: int, end: int, radius: int = 70) -> str:
    left = max(0, start - radius)
    right = min(len(text), end + radius)
    snippet = re.sub(r"\s+", " ", text[left:right]).strip()
    if len(snippet) > 140:
        snippet = snippet[:137].rstrip() + "..."
    return snippet


def _infer_proficiency(
    window: str, years: int | None, mention_count: int
) -> tuple[str, bool]:
    has_cue = False
    if ADVANCED_CUES.search(window):
        has_cue = True
        return "Advanced", has_cue
    if years is not None and years >= 5:
        return "Advanced", True
    if BEGINNER_CUES.search(window):
        has_cue = True
        return "Beginner", has_cue
    if INTERMEDIATE_CUES.search(window):
        has_cue = True
        return "Intermediate", has_cue
    if years is not None and years >= 2:
        return "Intermediate", True
    if mention_count >= 2:
        return "Intermediate", False
    return "Intermediate", False


def _extract_skills(text: str, skills: list[Skill]) -> list[dict[str, Any]]:
    extracted: dict[int, dict[str, Any]] = {}

    for skill in skills:
        candidates: list[tuple[str, bool, bool]] = [
            (skill.skill_name, False, skill.skill_name == "Go")
        ]
        for alias in SKILL_ALIASES.get(skill.skill_name, []):
            candidates.append((alias, True, alias == "R"))

        best: dict[str, Any] | None = None
        for term, is_alias, case_sensitive in candidates:
            pattern = _compile_term_pattern(term, case_sensitive=case_sensitive)
            matches = list(pattern.finditer(text))
            if not matches:
                continue

            first = matches[0]
            evidence = _extract_window(text, first.start(), first.end())
            years_match = YEARS_PATTERN.search(evidence)
            years_val = int(years_match.group(1)) if years_match else None
            if years_val is not None and years_val > 50:
                years_val = None

            proficiency, has_cue = _infer_proficiency(
                evidence, years_val, len(matches)
            )
            confidence = 0.85 if is_alias else 1.0
            if has_cue:
                confidence = min(1.0, round(confidence + 0.05, 2))
            else:
                confidence = round(confidence, 2)

            candidate = {
                "skill_id": skill.skill_id,
                "skill_name": skill.skill_name,
                "proficiency": proficiency,
                "confidence": confidence,
                "years_experience": years_val,
                "evidence": evidence,
            }
            if best is None or (
                candidate["confidence"],
                PROFICIENCY_RANK[candidate["proficiency"]],
            ) > (
                best["confidence"],
                PROFICIENCY_RANK[best["proficiency"]],
            ):
                best = candidate

        if best is not None:
            extracted[skill.skill_id] = best

    items = list(extracted.values())
    items.sort(
        key=lambda x: (-x["confidence"], -PROFICIENCY_RANK[x["proficiency"]], x["skill_name"])
    )
    return items


def _select_course_for_skill(
    courses_by_skill: dict[int, list[Course]],
    skill_id: int,
    required_proficiency: str,
) -> Course | None:
    pool = courses_by_skill.get(skill_id, [])
    if not pool:
        return None
    core_pool = [c for c in pool if c.course_type == "core"]
    chosen = core_pool if core_pool else pool
    exact = [c for c in chosen if c.level == required_proficiency]
    if exact:
        exact.sort(key=lambda c: (c.duration_hours, c.course_id))
        return exact[0]
    chosen.sort(
        key=lambda c: (
            PROFICIENCY_RANK.get(c.level, 99),
            c.duration_hours,
            c.course_id,
        )
    )
    return chosen[0]


def _score_role(
    role: Role, extracted_map: dict[int, dict[str, Any]]
) -> dict[str, Any]:
    req_skills = role.required_skills
    if not req_skills:
        return {
            "role_id": role.role_id,
            "role_name": role.role_name,
            "category": role.category,
            "match_percent": 0,
            "matched_skills": [],
            "missing_skills": [],
        }

    total_score = 0.0
    matched: list[str] = []
    missing: list[str] = []
    for rs in req_skills:
        skill_name = rs.skill.skill_name
        item = extracted_map.get(rs.skill_id)
        if item is None:
            missing.append(skill_name)
        else:
            if PROFICIENCY_RANK[item["proficiency"]] >= PROFICIENCY_RANK[rs.required_proficiency]:
                total_score += 1.0
            else:
                total_score += 0.6
            matched.append(skill_name)

    match_percent = int(round((total_score / len(req_skills)) * 100))
    return {
        "role_id": role.role_id,
        "role_name": role.role_name,
        "category": role.category,
        "match_percent": match_percent,
        "matched_skills": matched,
        "missing_skills": missing,
    }


def analyze_resume_text(text: str, learner: Learner) -> dict[str, Any]:
    skills = list(db.session.scalars(select(Skill).order_by(Skill.skill_id)).all())
    roles = list(
        db.session.scalars(
            select(Role)
            .options(selectinload(Role.required_skills).selectinload(RoleSkill.skill))
            .order_by(Role.role_id)
        ).all()
    )
    approved_courses = list(
        db.session.scalars(
            select(Course)
            .where(
                Course.approval_status == "approved",
                Course.is_visible.is_(True),
            )
            .options(selectinload(Course.skill))
            .order_by(Course.course_id)
        ).all()
    )
    courses_by_skill: dict[int, list[Course]] = {}
    for course in approved_courses:
        courses_by_skill.setdefault(course.skill_id, []).append(course)

    extracted_skills = _extract_skills(text, skills)
    extracted_map = {item["skill_id"]: item for item in extracted_skills}
    extracted_count = len(extracted_skills)

    role_scores = [_score_role(role, extracted_map) for role in roles]
    role_scores.sort(key=lambda r: (-r["match_percent"], -len(r["matched_skills"]), r["role_name"]))
    best_fit_roles = role_scores[:3] if extracted_count > 0 else []

    target_role = learner.target_role
    target_role_payload: dict[str, Any] | None = None
    gaps_for_target: list[dict[str, Any]] = []
    target_coverage_ratio = 0.0

    if target_role is not None:
        target_role_payload = {
            "role_id": target_role.role_id,
            "role_name": target_role.role_name,
        }
        req_skills = target_role.required_skills
        if req_skills:
            score_acc = 0.0
            for rs in req_skills:
                item = extracted_map.get(rs.skill_id)
                extracted_prof = item["proficiency"] if item else None
                if item is None:
                    gaps_for_target.append(
                        {
                            "skill_id": rs.skill_id,
                            "skill_name": rs.skill.skill_name,
                            "required_proficiency": rs.required_proficiency,
                            "extracted_proficiency": None,
                        }
                    )
                else:
                    if PROFICIENCY_RANK[extracted_prof] >= PROFICIENCY_RANK[rs.required_proficiency]:
                        score_acc += 1.0
                    else:
                        score_acc += 0.6
                        gaps_for_target.append(
                            {
                                "skill_id": rs.skill_id,
                                "skill_name": rs.skill.skill_name,
                                "required_proficiency": rs.required_proficiency,
                                "extracted_proficiency": extracted_prof,
                            }
                        )
            target_coverage_ratio = score_acc / len(req_skills)
    elif best_fit_roles:
        target_coverage_ratio = best_fit_roles[0]["match_percent"] / 100.0

    if extracted_count == 0:
        match_score = 0
    else:
        breadth_ratio = min(1.0, extracted_count / 6.0)
        strong_count = sum(
            1
            for item in extracted_skills
            if PROFICIENCY_RANK[item["proficiency"]] >= 2
            or item["years_experience"] is not None
        )
        depth_ratio = strong_count / extracted_count
        match_score = int(
            round(
                (0.60 * target_coverage_ratio + 0.25 * breadth_ratio + 0.15 * depth_ratio)
                * 100
            )
        )
        match_score = max(0, min(100, match_score))

    recommended_courses: list[dict[str, Any]] = []
    suggestions: list[str] = []
    seen_course_ids: set[int] = set()

    if target_role is None:
        if best_fit_roles:
            top = best_fit_roles[0]
            suggestions.append(
                f"Set a target role on Profile — your resume best fits {top['role_name']} ({top['match_percent']}% match)."
            )
        else:
            suggestions.append(
                "Add recognizable technical or domain skills to your resume and choose a target role on Profile."
            )
    elif not gaps_for_target:
        suggestions.append(
            f"Your resume covers all required skills for {target_role.role_name}. Consider advanced or elective courses to stand out."
        )
    else:
        for gap in gaps_for_target[:4]:
            course = _select_course_for_skill(
                courses_by_skill, gap["skill_id"], gap["required_proficiency"]
            )
            if course is not None and course.course_id not in seen_course_ids:
                seen_course_ids.add(course.course_id)
                recommended_courses.append(
                    {
                        "course_id": course.course_id,
                        "title": course.title,
                        "skill_name": course.skill.skill_name,
                        "level": course.level,
                        "duration_hours": course.duration_hours,
                    }
                )
                suggestions.append(
                    f"Strengthen {gap['skill_name']} (target: {gap['required_proficiency']}) by taking '{course.title}' ({course.duration_hours} hrs)."
                )
            else:
                suggestions.append(
                    f"Highlight hands-on experience or projects demonstrating {gap['skill_name']} at {gap['required_proficiency']} level."
                )

    if extracted_count == 0:
        suggestions.append(
            "Include clear skill keywords (e.g., Python, SQL, Power BI, AWS) in a dedicated Skills section."
        )
    elif len(suggestions) < 6:
        suggestions.append(
            "Quantify project outcomes with concrete metrics (e.g., reduced latency by 30%, automated weekly reports saving 5 hrs/week)."
        )

    if len(suggestions) < 3:
        suggestions.append(
            "Verify your top skills through course assessments in Smart LMS to display verified badges on your report."
        )

    suggestions = suggestions[:6]

    return {
        "match_score": match_score,
        "extracted_skills": extracted_skills,
        "best_fit_roles": best_fit_roles,
        "target_role": target_role_payload,
        "gaps_for_target_role": gaps_for_target,
        "suggestions": suggestions,
        "recommended_courses": recommended_courses,
    }


def persist_resume_analysis(
    learner_id: int, filename: str | None, result: dict[str, Any]
) -> ResumeAnalysis:
    top_role = (
        result["best_fit_roles"][0]["role_name"]
        if result["best_fit_roles"]
        else (result["target_role"]["role_name"] if result["target_role"] else None)
    )
    record = ResumeAnalysis(
        learner_id=learner_id,
        filename=filename,
        match_score=int(result["match_score"]),
        extracted_count=len(result["extracted_skills"]),
        top_role=top_role,
        summary_json=json.dumps(result),
    )
    db.session.add(record)
    db.session.flush()
    return record


def get_latest_resume_analysis(learner_id: int) -> dict[str, Any] | None:
    record = db.session.scalar(
        select(ResumeAnalysis)
        .where(ResumeAnalysis.learner_id == learner_id)
        .order_by(ResumeAnalysis.id.desc())
        .limit(1)
    )
    if record is None:
        return None
    try:
        summary = json.loads(record.summary_json)
    except ValueError:
        summary = {}
    return {
        "analysis_id": record.id,
        "filename": record.filename,
        "match_score": record.match_score,
        "extracted_count": record.extracted_count,
        "top_role": record.top_role,
        "created_at": record.created_at.isoformat() if record.created_at else None,
        **summary,
    }
