from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ProficiencyLevel = Literal["Beginner", "Intermediate", "Advanced"]
EnrollmentStatus = Literal["Not Started", "In Progress", "Completed"]
CourseType = Literal["core", "elective"]


class SkillAssignmentItem(BaseModel):
    skill_id: int = Field(gt=0)
    proficiency: ProficiencyLevel


class LearnerCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    target_role_id: Optional[int] = Field(default=None, gt=0)
    target_role_text: Optional[str] = Field(default=None, max_length=150)

    @field_validator("name", "email")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field must not be blank.")
        return cleaned

    @field_validator("target_role_text")
    @classmethod
    def strip_role_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("email")
    @classmethod
    def lowercase_email(cls, value: str) -> str:
        if "@" not in value:
            raise ValueError("Email must contain '@'.")
        return value.lower()

    @model_validator(mode="after")
    def require_role_reference(self) -> "LearnerCreate":
        if self.target_role_id is None and self.target_role_text is None:
            raise ValueError(
                "Either target_role_id or target_role_text must be provided."
            )
        return self


class TargetRoleUpdate(BaseModel):
    target_role_id: int = Field(gt=0)


class SkillsUpdate(BaseModel):
    skills: list[SkillAssignmentItem]


class EnrollmentCreate(BaseModel):
    course_id: int = Field(gt=0)


class ProgressUpdate(BaseModel):
    status: EnrollmentStatus
    assessment_score: Optional[int] = Field(default=None, ge=0, le=100)


class ResolveRoleRequest(BaseModel):
    role_text: str = Field(min_length=1, max_length=150)
    dry_run: bool = True
    manual_skill_ids: list[int] = Field(default_factory=list)

    @field_validator("role_text")
    @classmethod
    def strip_role_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("role_text must not be blank.")
        return cleaned


class RoleRequiredSkillResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    skill_id: int
    skill_name: str
    required_proficiency: ProficiencyLevel


class RoleSummaryResponse(BaseModel):
    role_id: Optional[int] = None
    role_name: str
    category: Optional[str] = None
    is_custom: bool = False
    required_skills: list[RoleRequiredSkillResponse]


class ResolveRoleResponse(BaseModel):
    match_type: Literal["exact", "alias", "fuzzy", "inferred", "unknown"]
    confidence: float
    role: RoleSummaryResponse


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=100)
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=6, max_length=128)
    role: str = Field(default="learner")

    @field_validator("full_name", "email", "role")
    @classmethod
    def strip_auth_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field must not be blank.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_register_email(cls, value: str) -> str:
        if "@" not in value:
            raise ValueError("Email must contain '@'.")
        return value.lower()


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=150)
    password: str = Field(min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_login_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if "@" not in cleaned:
            raise ValueError("Email must contain '@'.")
        return cleaned
