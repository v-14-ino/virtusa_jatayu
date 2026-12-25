export type Proficiency = 'Beginner' | 'Intermediate' | 'Advanced';

export type ProficiencyInput = 'None' | Proficiency;

export type EnrollmentStatus = 'Not Started' | 'In Progress' | 'Completed';

export type CourseType = 'core' | 'elective';

export type RoleMatchType = 'exact' | 'alias' | 'fuzzy' | 'inferred' | 'unknown';

export type AdditionalCourseRelation = 'related' | 'elective';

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
  category: string;
  required_skills: RoleRequiredSkill[];
  aliases: string[];
  is_custom?: boolean;
}

export interface RoleResolveResult {
  query: string;
  normalized_query: string;
  match_type: RoleMatchType;
  confidence: number;
  role_id: number | null;
  role_name: string;
  category: string;
  is_custom: boolean;
  required_skills: RoleRequiredSkill[];
}

export interface KeywordSkillRule {
  keyword: string;
  skills: {
    skill_name: string;
    required_proficiency?: Proficiency;
  }[];
}

export interface Skill {
  skill_id: number;
  skill_name: string;
  category: string;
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
  target_role_id: number;
}

export interface CreateLearnerResponse {
  learner_id: number;
  name: string;
  email: string;
  target_role_id: number;
}

export interface Learner {
  learner_id: number;
  name: string;
  email?: string;
  target_role_id: number;
  target_role: string;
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
  target_role: string;
  gaps: SkillGap[];
}

export interface Course {
  course_id: number;
  title: string;
  skill_id: number;
  skill_name: string;
  level: Proficiency;
  duration_hours: number;
  pass_threshold: number;
  course_type: CourseType;
}

export interface CourseRecommendation {
  course_id: number;
  title: string;
  skill_id?: number;
  skill_name?: string;
  level: Proficiency;
  duration_hours: number;
  pass_threshold?: number;
  course_type?: CourseType;
  relation?: AdditionalCourseRelation;
}

export interface SkillRecommendationGroup {
  skill_id: number;
  skill_name: string;
  courses: CourseRecommendation[];
}

export interface AdditionalCourse extends Course {
  relation: AdditionalCourseRelation;
}

export interface AdditionalCourseGroups {
  related: AdditionalCourse[];
  elective: AdditionalCourse[];
}

export interface RecommendationResponse {
  gap_recommendations: SkillRecommendationGroup[];
  additional_courses: AdditionalCourseGroups;
}

export interface EnrollPayload {
  course_id: number;
}

export interface Enrollment {
  enrollment_id: number;
  course_id: number;
  status: EnrollmentStatus;
  assessment_score?: number | null;
  title?: string;
  skill_id?: number;
  skill_name?: string;
  level?: Proficiency;
  duration_hours?: number;
  pass_threshold?: number;
  course_type?: CourseType;
}

export interface UpdateEnrollmentPayload {
  status: EnrollmentStatus;
  assessment_score: number | null;
}

export interface LearnerReport {
  learner: Learner;
  current_skills: LearnerSkill[];
  gaps: SkillGap[];
  recommendations: RecommendationResponse;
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
