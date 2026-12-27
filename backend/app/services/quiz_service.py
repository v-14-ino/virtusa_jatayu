import json
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import selectinload
from werkzeug.exceptions import BadRequest, NotFound

from app.extensions import db
from app.models import (
    AssessmentAttempt,
    AssessmentQuestion,
    Course,
    Enrollment,
    Learner,
)
from app.services.audit_service import log_action
from app.services.progress import update_enrollment_progress


def _require_learner_course_enrollment(
    learner_id: int, course_id: int
) -> tuple[Learner, Course, Enrollment]:
    learner = db.session.get(Learner, learner_id)
    if learner is None:
        raise NotFound(f"Learner {learner_id} not found.")

    course = db.session.scalar(
        select(Course)
        .where(Course.course_id == course_id)
        .options(selectinload(Course.skill))
    )
    if course is None:
        raise NotFound(f"Course {course_id} not found.")

    enrollment = db.session.scalar(
        select(Enrollment).where(
            Enrollment.learner_id == learner_id,
            Enrollment.course_id == course_id,
        )
    )
    if enrollment is None:
        raise BadRequest("Enroll in the course before taking the quiz.")

    return learner, course, enrollment


def get_quiz_for_course(learner_id: int, course_id: int) -> dict[str, Any]:
    _learner, course, _enrollment = _require_learner_course_enrollment(
        learner_id, course_id
    )
    questions = db.session.scalars(
        select(AssessmentQuestion)
        .where(AssessmentQuestion.course_id == course_id)
        .order_by(AssessmentQuestion.id.asc())
    ).all()

    if not questions:
        return {
            "available": False,
            "message": "Quiz not available for this course yet. Use manual assessment entry.",
        }

    return {
        "available": True,
        "course_id": course.course_id,
        "title": course.title,
        "skill_id": course.skill_id,
        "skill_name": course.skill.skill_name if course.skill else "",
        "pass_threshold": course.pass_threshold,
        "questions": [
            {
                "question_id": q.id,
                "question_text": q.question_text,
                "options": json.loads(q.options_json),
                "points": q.points,
            }
            for q in questions
        ],
    }


def submit_quiz(
    learner_id: int,
    course_id: int,
    answers: list[int],
    actor_user_id: int | None = None,
) -> dict[str, Any]:
    learner, course, enrollment = _require_learner_course_enrollment(
        learner_id, course_id
    )
    questions = db.session.scalars(
        select(AssessmentQuestion)
        .where(AssessmentQuestion.course_id == course_id)
        .order_by(AssessmentQuestion.id.asc())
    ).all()
    if not questions:
        raise BadRequest("Quiz not available for this course.")

    if len(answers) != len(questions):
        raise BadRequest(
            f"Expected {len(questions)} answers, received {len(answers)}."
        )

    score = 0
    max_score = 0
    correct_count = 0
    for idx, (question, selected) in enumerate(zip(questions, answers)):
        if isinstance(selected, bool) or not isinstance(selected, int):
            raise BadRequest(f"Answer at index {idx} must be an integer.")
        options = json.loads(question.options_json)
        if selected < 0 or selected >= len(options):
            raise BadRequest(
                f"Answer index {selected} out of range for question {question.id}."
            )
        max_score += question.points
        if selected == question.correct_index:
            score += question.points
            correct_count += 1

    if max_score <= 0:
        raise BadRequest("Quiz has no gradable questions.")

    percent_raw = (score / max_score) * 100
    percent_score = round(percent_raw)
    passed = percent_raw >= course.pass_threshold

    attempt = AssessmentAttempt(
        learner_id=learner.learner_id,
        course_id=course.course_id,
        score=score,
        max_score=max_score,
        passed=passed,
        answers_json=json.dumps(answers),
        attempted_at=datetime.now(timezone.utc),
    )
    db.session.add(attempt)
    db.session.flush()
    attempt_id = attempt.id

    enrollment_summary: dict[str, Any] | None = None
    skill_verified = False
    if passed:
        target_score = percent_score
        if (
            enrollment.status == "Completed"
            and enrollment.assessment_score is not None
        ):
            target_score = max(enrollment.assessment_score, percent_score)
        log_action(
            actor_user_id=actor_user_id,
            action="quiz.passed",
            entity_type="assessment_attempt",
            entity_id=attempt_id,
            details={
                "learner_id": learner.learner_id,
                "course_id": course.course_id,
                "score": score,
                "max_score": max_score,
                "passed": True,
            },
        )
        db.session.commit()
        updated = update_enrollment_progress(
            learner, course.course_id, "Completed", target_score
        )
        if updated is not None:
            skill_verified = True
            enrollment_summary = {
                "status": updated["status"],
                "assessment_score": updated["assessment_score"],
            }
    else:
        log_action(
            actor_user_id=actor_user_id,
            action="quiz.failed",
            entity_type="assessment_attempt",
            entity_id=attempt_id,
            details={
                "learner_id": learner.learner_id,
                "course_id": course.course_id,
                "score": score,
                "max_score": max_score,
                "passed": False,
            },
        )
        db.session.commit()

    return {
        "attempt_id": attempt_id,
        "course_id": course.course_id,
        "score": score,
        "max_score": max_score,
        "passed": passed,
        "correct_count": correct_count,
        "total_questions": len(questions),
        "pass_threshold": course.pass_threshold,
        "skill_verified": skill_verified,
        "enrollment": enrollment_summary,
    }


def get_attempt_history(learner_id: int, limit: int = 50) -> list[dict[str, Any]]:
    learner = db.session.get(Learner, learner_id)
    if learner is None:
        raise NotFound(f"Learner {learner_id} not found.")

    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1 or limit > 200:
        raise BadRequest("limit must be an integer between 1 and 200.")

    attempts = db.session.scalars(
        select(AssessmentAttempt)
        .where(AssessmentAttempt.learner_id == learner_id)
        .options(selectinload(AssessmentAttempt.course).selectinload(Course.skill))
        .order_by(AssessmentAttempt.attempted_at.desc(), AssessmentAttempt.id.desc())
        .limit(limit)
    ).all()

    return [
        {
            "attempt_id": item.id,
            "course_id": item.course_id,
            "course_title": item.course.title if item.course else "",
            "skill_name": (
                item.course.skill.skill_name
                if item.course and item.course.skill
                else ""
            ),
            "score": item.score,
            "max_score": item.max_score,
            "passed": item.passed,
            "attempted_at": item.attempted_at.isoformat(),
        }
        for item in attempts
    ]
