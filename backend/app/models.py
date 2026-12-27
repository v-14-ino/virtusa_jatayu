from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Skill(db.Model):
    __tablename__ = "skills"

    skill_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    skill_name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    role_skills: Mapped[list["RoleSkill"]] = relationship(back_populates="skill")
    courses: Mapped[list["Course"]] = relationship(back_populates="skill")


class Role(db.Model):
    __tablename__ = "roles"

    role_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    role_name: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    is_custom: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    normalized_name: Mapped[Optional[str]] = mapped_column(
        String(150), unique=True, nullable=True
    )
    source_text: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    aliases: Mapped[list["RoleAlias"]] = relationship(
        back_populates="role", cascade="all, delete-orphan"
    )
    required_skills: Mapped[list["RoleSkill"]] = relationship(
        back_populates="role", cascade="all, delete-orphan"
    )
    learners: Mapped[list["Learner"]] = relationship(back_populates="target_role")


class RoleAlias(db.Model):
    __tablename__ = "role_aliases"

    alias_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    alias_normalized: Mapped[str] = mapped_column(
        String(150), unique=True, nullable=False
    )
    role_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("roles.role_id", ondelete="CASCADE"), nullable=False
    )

    role: Mapped["Role"] = relationship(back_populates="aliases")


class RoleSkill(db.Model):
    __tablename__ = "role_skills"
    __table_args__ = (
        CheckConstraint(
            "required_proficiency IN ('Beginner', 'Intermediate', 'Advanced')",
            name="ck_role_skills_proficiency",
        ),
        UniqueConstraint("role_id", "skill_id", name="uq_role_skills_role_skill"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    role_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("roles.role_id", ondelete="CASCADE"), nullable=False
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False
    )
    required_proficiency: Mapped[str] = mapped_column(String(20), nullable=False)

    role: Mapped["Role"] = relationship(back_populates="required_skills")
    skill: Mapped["Skill"] = relationship(back_populates="role_skills")


class KeywordSkillMap(db.Model):
    __tablename__ = "keyword_skill_map"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    keyword: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False
    )

    skill: Mapped["Skill"] = relationship()


class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "role IN ('learner', 'trainer', 'admin')",
            name="ck_users_role",
        ),
    )

    user_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    email: Mapped[str] = mapped_column(String(150), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(100), nullable=False)
    role: Mapped[str] = mapped_column(
        String(20), nullable=False, default="learner", server_default="learner"
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    learner: Mapped[Optional["Learner"]] = relationship(
        back_populates="user", uselist=False
    )
    trainer_profile: Mapped[Optional["TrainerProfile"]] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    qualifications: Mapped[list["TrainerQualification"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class TrainerProfile(db.Model):
    __tablename__ = "trainer_profiles"
    __table_args__ = (
        CheckConstraint(
            "experience_years >= 0 AND experience_years <= 50",
            name="ck_trainer_profiles_experience_years",
        ),
    )

    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), primary_key=True
    )
    specialization: Mapped[str] = mapped_column(String(120), nullable=False)
    experience_years: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    user: Mapped["User"] = relationship(back_populates="trainer_profile")


class TrainerQualification(db.Model):
    __tablename__ = "trainer_qualifications"
    __table_args__ = (
        CheckConstraint(
            "proficiency IN ('Beginner', 'Intermediate', 'Advanced')",
            name="ck_trainer_qualifications_proficiency",
        ),
        CheckConstraint(
            "status IN ('pending', 'approved', 'rejected')",
            name="ck_trainer_qualifications_status",
        ),
        UniqueConstraint("user_id", "skill_id", name="uq_trainer_qual_user_skill"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="CASCADE"), nullable=False
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False
    )
    proficiency: Mapped[str] = mapped_column(String(20), nullable=False)
    years_experience: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="approved", server_default="approved"
    )
    review_note: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    user: Mapped["User"] = relationship(back_populates="qualifications")
    skill: Mapped["Skill"] = relationship()


class Learner(db.Model):
    __tablename__ = "learners"

    learner_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(
        Integer,
        ForeignKey("users.user_id", ondelete="SET NULL"),
        unique=True,
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[Optional[str]] = mapped_column(
        String(150), unique=True, nullable=True
    )
    target_role_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("roles.role_id", ondelete="SET NULL"), nullable=True
    )
    initial_gap_count: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    user: Mapped[Optional["User"]] = relationship(back_populates="learner")
    target_role: Mapped[Optional["Role"]] = relationship(back_populates="learners")
    skills: Mapped[list["LearnerSkill"]] = relationship(
        back_populates="learner", cascade="all, delete-orphan"
    )
    enrollments: Mapped[list["Enrollment"]] = relationship(
        back_populates="learner", cascade="all, delete-orphan"
    )


class LearnerSkill(db.Model):
    __tablename__ = "learner_skills"
    __table_args__ = (
        CheckConstraint(
            "proficiency IN ('Beginner', 'Intermediate', 'Advanced')",
            name="ck_learner_skills_proficiency",
        ),
        UniqueConstraint("learner_id", "skill_id", name="uq_learner_skills_pair"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learners.learner_id", ondelete="CASCADE"), nullable=False
    )
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False
    )
    proficiency: Mapped[str] = mapped_column(String(20), nullable=False)
    verified: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )

    learner: Mapped["Learner"] = relationship(back_populates="skills")
    skill: Mapped["Skill"] = relationship()


class Course(db.Model):
    __tablename__ = "courses"
    __table_args__ = (
        CheckConstraint(
            "course_type IN ('core', 'elective')",
            name="ck_courses_course_type",
        ),
        CheckConstraint(
            "approval_status IN ('pending', 'approved', 'rejected')",
            name="ck_courses_approval_status",
        ),
    )

    course_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    skill_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("skills.skill_id", ondelete="CASCADE"), nullable=False
    )
    level: Mapped[str] = mapped_column(String(20), nullable=False)
    duration_hours: Mapped[int] = mapped_column(Integer, nullable=False)
    pass_threshold: Mapped[int] = mapped_column(
        Integer, nullable=False, default=60, server_default="60"
    )
    course_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default="core", server_default="core"
    )
    category: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    review_note: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    approval_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pending", server_default="pending"
    )
    is_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    created_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True, default=_utc_now
    )

    skill: Mapped["Skill"] = relationship(back_populates="courses")
    creator: Mapped[Optional["User"]] = relationship(
        foreign_keys=[created_by_user_id]
    )
    enrollments: Mapped[list["Enrollment"]] = relationship(
        back_populates="course", cascade="all, delete-orphan"
    )


class Enrollment(db.Model):
    __tablename__ = "enrollments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('Not Started', 'In Progress', 'Completed')",
            name="ck_enrollments_status",
        ),
        UniqueConstraint("learner_id", "course_id", name="uq_enrollments_pair"),
    )

    enrollment_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learners.learner_id", ondelete="CASCADE"), nullable=False
    )
    course_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="Not Started",
        server_default="Not Started",
    )
    assessment_score: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    assigned_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    assigned_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now
    )

    learner: Mapped["Learner"] = relationship(back_populates="enrollments")
    course: Mapped["Course"] = relationship(back_populates="enrollments")


class AuditLog(db.Model):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    actor_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True
    )
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    entity_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    actor: Mapped[Optional["User"]] = relationship(foreign_keys=[actor_user_id])


class ResumeAnalysis(db.Model):
    __tablename__ = "resume_analyses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learners.learner_id", ondelete="CASCADE"), nullable=False
    )
    filename: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    match_score: Mapped[int] = mapped_column(Integer, nullable=False)
    extracted_count: Mapped[int] = mapped_column(Integer, nullable=False)
    top_role: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    summary_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    learner: Mapped["Learner"] = relationship()


class AiChatMessage(db.Model):
    __tablename__ = "ai_chat_messages"
    __table_args__ = (
        CheckConstraint(
            "role IN ('user', 'assistant')",
            name="ck_ai_chat_messages_role",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learners.learner_id", ondelete="CASCADE"), nullable=False
    )
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    learner: Mapped["Learner"] = relationship()


class AssessmentQuestion(db.Model):
    __tablename__ = "assessment_questions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    course_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False
    )
    question_text: Mapped[str] = mapped_column(Text, nullable=False)
    options_json: Mapped[str] = mapped_column(Text, nullable=False)
    correct_index: Mapped[int] = mapped_column(Integer, nullable=False)
    points: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1, server_default="1"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    course: Mapped["Course"] = relationship()


class AssessmentAttempt(db.Model):
    __tablename__ = "assessment_attempts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    learner_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("learners.learner_id", ondelete="CASCADE"), nullable=False
    )
    course_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("courses.course_id", ondelete="CASCADE"), nullable=False
    )
    score: Mapped[int] = mapped_column(Integer, nullable=False)
    max_score: Mapped[int] = mapped_column(Integer, nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    answers_json: Mapped[str] = mapped_column(Text, nullable=False)
    attempted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    learner: Mapped["Learner"] = relationship()
    course: Mapped[Optional["Course"]] = relationship()
