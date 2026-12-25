export type Proficiency = 'Beginner' | 'Intermediate' | 'Advanced';

export type ProficiencyInput = 'None' | Proficiency;

export type EnrollmentStatus = 'Not Started' | 'In Progress' | 'Completed';

export type CourseType = 'core' | 'elective';

export type RoleMatchType = 'exact' | 'alias' | 'fuzzy' | 'inferred' | 'unknown';

export type AdditionalCourseRelation = 'related' | 'elective';

export type ApiAdditionalCourseRelation = 'role_related' | 'other';

export interface HealthResponse {
  status: string;
}

export interface RoleRequiredSkill {
  skill_id: number;
  skill_name: string;
  required_proficiency: Proficiency;
}

export interface Role {
  role_id: number;
  role_name: string;
  category: string | null;
  is_custom?: boolean;
  required_skills: RoleRequiredSkill[];
}

export interface RoleResolveResult {
  match_type: RoleMatchType;
  confidence: number;
  role: {
    role_id: number | null;
    role_name: string;
    category: string | null;
    is_custom: boolean;
    required_skills: RoleRequiredSkill[];
  };
}

export interface Skill {
  skill_id: number;
  skill_name: string;
  category: string | null;
}

export interface LearnerSkill {
  skill_id: number;
  skill_name: string;
  proficiency: Proficiency;
  verified: boolean;
}

export interface CreateLearnerPayload {
  name: string;
  email: string;
  target_role_id?: number;
  target_role_text?: string;
}

export interface CreateLearnerResponse {
  learner_id: number;
  name: string;
  email: string | null;
  target_role_id: number | null;
}

export interface Learner {
  learner_id: number;
  name: string;
  email?: string | null;
  target_role_id: number | null;
  target_role: string | null;
  current_skills: LearnerSkill[];
}

export interface SkillAssignment {
  skill_id: number;
  proficiency: Proficiency;
}

export interface UpdateLearnerSkillsPayload {
  skills: SkillAssignment[];
}

export interface SkillGap {
  skill_id: number;
  skill_name: string;
  current_proficiency: Proficiency | null;
  required_proficiency: Proficiency;
}

export interface GapsResponse {
  learner_id: number;
  target_role: string | null;
  gaps: SkillGap[];
}

export interface CourseRecommendation {
  course_id: number;
  title: string;
  level: Proficiency;
  duration_hours: number;
  pass_threshold?: number;
  relation?: AdditionalCourseRelation;
}

export interface SkillRecommendationGroup {
  skill_id: number;
  skill_name: string;
  courses: CourseRecommendation[];
}

export interface AdditionalCourse {
  course_id: number;
  title: string;
  skill_name: string;
  level: Proficiency;
  duration_hours: number;
  course_type: CourseType;
  relation: ApiAdditionalCourseRelation;
}

export interface RecommendationResponse {
  learner_id: number;
  target_role: string | null;
  gap_recommendations: SkillRecommendationGroup[];
  additional_courses: AdditionalCourse[];
}

export interface Enrollment {
  enrollment_id: number;
  course_id: number;
  status: EnrollmentStatus;
  assessment_score?: number | null;
  title?: string;
  skill_name?: string;
}

export interface UpdateEnrollmentPayload {
  status: EnrollmentStatus;
  assessment_score: number | null;
}

export interface ReportLearner {
  learner_id: number;
  name: string;
  email: string | null;
  target_role_id: number | null;
  target_role: string | null;
}

export interface LearnerReport {
  learner: ReportLearner;
  current_skills: LearnerSkill[];
  gaps: SkillGap[];
  recommendations: {
    gap_recommendations: SkillRecommendationGroup[];
    additional_courses: AdditionalCourse[];
  };
  enrollments: Enrollment[];
  progress_percent: number;
  generated_at: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
  };
}

export type UserRole = 'learner' | 'trainer' | 'admin';

export interface AuthUser {
  user_id: number;
  email: string;
  full_name: string;
  role: UserRole;
  created_at: string | null;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  learner_id: number | null;
}

export interface MeResponse {
  user: AuthUser;
  learner_id: number | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface RoadmapStep {
  step: number;
  skill_id: number;
  skill_name: string;
  course_id: number;
  title: string;
  level: Proficiency;
  duration_hours: number;
  status: EnrollmentStatus;
  reason: string;
  prerequisite_for: string[];
}

export interface RoadmapResponse {
  learner_id: number;
  target_role: string;
  total_hours: number;
  estimated_weeks: number;
  steps: RoadmapStep[];
  skipped_completed_skills: string[];
}

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface TrainerQualification {
  skill_id: number;
  skill_name: string;
  proficiency: Proficiency;
  years_experience: number;
}

export interface TrainerCourse {
  course_id: number;
  title: string;
  skill_id: number;
  skill_name: string | null;
  level: Proficiency;
  duration_hours: number;
  course_type: CourseType;
  approval_status: ApprovalStatus;
  is_visible: boolean;
  review_note: string | null;
  description: string | null;
  pass_threshold?: number;
  created_at: string | null;
}

export interface AssignableCourse {
  course_id: number;
  title: string;
  skill_id: number;
  skill_name: string;
  level: Proficiency;
  duration_hours: number;
  course_type: CourseType;
}

export interface TrainerLearner {
  learner_id: number;
  name: string;
  email: string | null;
  target_role: string | null;
  is_active: boolean;
  gaps_count: number;
  progress_pct: number;
}

export interface CourseWritePayload {
  title: string;
  skill_id: number;
  level: Proficiency;
  duration_hours: number;
  course_type: CourseType;
  description?: string;
  pass_threshold?: number;
}

export interface AssignmentResult {
  enrollment_id?: number;
  learner_id?: number;
  course_id: number;
  status: EnrollmentStatus;
  assigned_by_user_id?: number | null;
  assigned_at?: string | null;
  created?: boolean;
}
