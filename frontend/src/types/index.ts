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

export interface TrainerProfile {
  specialization: string;
  experience_years: number;
}

export interface RequestedQualificationInput {
  skill_id: number;
  proficiency?: Proficiency;
  years_experience?: number;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
  learner_id: number | null;
  trainer_profile?: TrainerProfile | null;
  pending_qualifications_count?: number;
}

export interface MeResponse {
  user: AuthUser;
  learner_id: number | null;
  trainer_profile?: TrainerProfile | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role?: 'learner' | 'trainer';
  trainer_profile?: TrainerProfile;
  requested_qualifications?: RequestedQualificationInput[];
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

export type QualificationStatus = 'pending' | 'approved' | 'rejected';

export interface TrainerQualification {
  skill_id: number;
  skill_name: string;
  proficiency: Proficiency;
  years_experience: number;
  status: QualificationStatus;
  review_note: string | null;
}

export interface TrainerProfileResponse {
  specialization: string | null;
  experience_years: number;
  qualifications: TrainerQualification[];
}

export interface TrainerQualificationDecisionPayload {
  decision: 'approve' | 'reject';
  note?: string;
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

export interface AdminAuditLog {
  id: number;
  actor_user_id: number | null;
  actor_email: string | null;
  actor_name: string | null;
  action: string;
  entity_type: string;
  entity_id: number | null;
  details: string | null;
  created_at: string | null;
}

export interface AdminOverview {
  users_total: number;
  trainers_active: number;
  trainers_inactive: number;
  learners_active: number;
  learners_inactive: number;
  courses_pending: number;
  courses_approved: number;
  courses_rejected: number;
  courses_visible: number;
  enrollments_total: number;
  recent_audit: AdminAuditLog[];
}

export interface AdminTrainer {
  user_id: number;
  full_name: string;
  email: string;
  role?: UserRole;
  is_active: boolean;
  specialization: string | null;
  experience_years: number;
  created_at: string | null;
  qualifications: TrainerQualification[];
}

export interface AdminLearner {
  learner_id: number;
  name: string;
  email: string | null;
  user_id: number | null;
  target_role_id: number | null;
  target_role: string | null;
  is_active: boolean;
  created_at: string | null;
}

export interface AdminCourse {
  course_id: number;
  title: string;
  skill_id: number;
  skill_name: string | null;
  level: Proficiency;
  duration_hours: number;
  course_type: CourseType;
  pass_threshold?: number;
  description: string | null;
  approval_status: ApprovalStatus;
  is_visible: boolean;
  review_note: string | null;
  created_by_user_id?: number | null;
  creator_name: string | null;
  creator_email: string | null;
  created_at: string | null;
}

export interface AdminQualificationInput {
  skill_id: number;
  proficiency: Proficiency;
  years_experience: number;
}

export interface AdminTrainerCreatePayload {
  full_name: string;
  email: string;
  password: string;
  specialization?: string;
  experience_years?: number;
  qualifications: AdminQualificationInput[];
}

export interface AdminTrainerUpdatePayload {
  full_name?: string;
  email?: string;
  specialization?: string;
  experience_years?: number;
  is_active?: boolean;
  qualifications?: AdminQualificationInput[];
}

export interface AdminLearnerCreatePayload {
  full_name: string;
  email: string;
  password: string;
  target_role_id?: number | null;
}

export interface AdminLearnerUpdatePayload {
  name?: string;
  email?: string;
  target_role_id?: number | null;
  is_active?: boolean;
}

export interface CourseApprovalPayload {
  decision: 'approve' | 'reject';
  note?: string;
}

export interface ExtractedResumeSkill {
  skill_id: number;
  skill_name: string;
  proficiency: Proficiency;
  confidence: number;
  years_experience: number | null;
  evidence: string;
}

export interface BestFitRole {
  role_id: number;
  role_name: string;
  category: string | null;
  match_percent: number;
  matched_skills: string[];
  missing_skills: string[];
}

export interface ResumeGapItem {
  skill_id: number;
  skill_name: string;
  required_proficiency: Proficiency;
  extracted_proficiency: string | null;
}

export interface RecommendedResumeCourse {
  course_id: number;
  title: string;
  skill_name: string;
  level: string;
  duration_hours: number;
}

export interface ResumeAnalysisResult {
  analysis_id?: number;
  filename?: string | null;
  created_at?: string | null;
  match_score: number;
  extracted_skills: ExtractedResumeSkill[];
  best_fit_roles: BestFitRole[];
  target_role: { role_id: number; role_name: string } | null;
  gaps_for_target_role: ResumeGapItem[];
  suggestions: string[];
  recommended_courses: RecommendedResumeCourse[];
}

export interface LatestResumeAnalysisResponse {
  analysis: ResumeAnalysisResult | null;
}

export interface AiChatMessage {
  id?: number;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string | null;
}

export interface LanguageOption {
  code: string;
  name: string;
  native_name: string;
}

export interface AiChatResponse {
  reply: string;
  suggested_prompts: string[];
  language?: string;
  language_name?: string;
  provider?: string;
  topics?: string[];
}

export interface AiChatHistoryResponse {
  learner_id: number;
  messages: AiChatMessage[];
}

export interface QuizQuestion {
  question_id: number;
  question_text: string;
  options: string[];
  points: number;
}

export interface QuizResponse {
  available: boolean;
  message?: string;
  course_id?: number;
  title?: string;
  skill_id?: number;
  skill_name?: string;
  pass_threshold?: number;
  questions?: QuizQuestion[];
}

export interface QuizSubmitRequest {
  answers: number[];
}

export interface QuizEnrollmentUpdate {
  status: string;
  assessment_score: number;
}

export interface QuizSubmitResult {
  attempt_id: number;
  course_id: number;
  score: number;
  max_score: number;
  passed: boolean;
  correct_count: number;
  total_questions: number;
  pass_threshold: number;
  skill_verified: boolean;
  enrollment: QuizEnrollmentUpdate | null;
}

export interface AssessmentAttempt {
  attempt_id: number;
  course_id: number;
  course_title: string;
  skill_name: string;
  score: number;
  max_score: number;
  passed: boolean;
  attempted_at: string;
}
