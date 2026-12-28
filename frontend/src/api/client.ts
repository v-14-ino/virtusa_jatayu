import axios from 'axios';
import type {
  AdminAuditLog,
  AdminCourse,
  AdminLearner,
  AdminLearnerCreatePayload,
  AdminLearnerUpdatePayload,
  AdminOverview,
  AdminTrainer,
  AdminTrainerCreatePayload,
  AdminTrainerUpdatePayload,
  AiChatHistoryResponse,
  AiChatMessage,
  AiChatResponse,
  ApiErrorBody,
  AssessmentAttempt,
  AssignableCourse,
  AssignmentResult,
  AuthResponse,
  CourseApprovalPayload,
  CourseWritePayload,
  CreateLearnerPayload,
  CreateLearnerResponse,
  Enrollment,
  GapsResponse,
  HealthResponse,
  LanguageOption,
  LatestResumeAnalysisResponse,
  Learner,
  LearnerReport,
  LoginPayload,
  MeResponse,
  QuizResponse,
  QuizSubmitResult,
  RecommendationResponse,
  RegisterPayload,
  ResumeAnalysisResult,
  RoadmapResponse,
  Role,
  RoleResolveResult,
  Skill,
  SkillAssignment,
  TrainerCourse,
  TrainerLearner,
  TrainerProfileResponse,
  TrainerQualification,
  TrainerQualificationDecisionPayload,
  UpdateEnrollmentPayload,
} from '../types';

export const AUTH_TOKEN_KEY = 'smart_lms_token';

const baseURL: string =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const serverMessage = err.response?.data?.error?.message;
    if (typeof serverMessage === 'string' && serverMessage.trim().length > 0) {
      return serverMessage;
    }
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'An unexpected error occurred.';
}

export function isNotFoundError(err: unknown): boolean {
  return axios.isAxiosError(err) && err.response?.status === 404;
}

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await apiClient.get<HealthResponse>('/api/health');
  return data;
}

export async function fetchSkills(): Promise<Skill[]> {
  const { data } = await apiClient.get<Skill[]>('/api/skills');
  return data;
}

export async function fetchRoles(q?: string, limit = 20): Promise<Role[]> {
  const params: Record<string, string | number> = { limit };
  if (q && q.trim().length > 0) {
    params.q = q.trim();
  }
  const { data } = await apiClient.get<Role[]>('/api/roles', { params });
  return data;
}

export async function fetchRoleById(roleId: number): Promise<Role> {
  const { data } = await apiClient.get<Role>(`/api/roles/${roleId}`);
  return data;
}

export async function resolveRoleApi(
  roleText: string,
  dryRun = true,
  manualSkillIds: number[] = []
): Promise<RoleResolveResult> {
  const { data } = await apiClient.post<RoleResolveResult>('/api/roles/resolve', {
    role_text: roleText,
    dry_run: dryRun,
    manual_skill_ids: manualSkillIds,
  });
  return data;
}

export async function createLearnerApi(
  payload: CreateLearnerPayload
): Promise<CreateLearnerResponse> {
  const { data } = await apiClient.post<CreateLearnerResponse>(
    '/api/learners',
    payload
  );
  return data;
}

export async function fetchLearner(learnerId: number): Promise<Learner> {
  const { data } = await apiClient.get<Learner>(`/api/learners/${learnerId}`);
  return data;
}

export async function updateLearnerSkillsApi(
  learnerId: number,
  skills: SkillAssignment[]
): Promise<Learner> {
  const { data } = await apiClient.put<Learner>(
    `/api/learners/${learnerId}/skills`,
    { skills }
  );
  return data;
}

export async function updateTargetRoleApi(
  learnerId: number,
  targetRoleId: number
): Promise<Learner> {
  const { data } = await apiClient.put<Learner>(
    `/api/learners/${learnerId}/target-role`,
    { target_role_id: targetRoleId }
  );
  return data;
}

export async function fetchGaps(learnerId: number): Promise<GapsResponse> {
  const { data } = await apiClient.get<GapsResponse>(
    `/api/learners/${learnerId}/gaps`
  );
  return data;
}

export async function fetchRecommendations(
  learnerId: number
): Promise<RecommendationResponse> {
  const { data } = await apiClient.get<RecommendationResponse>(
    `/api/learners/${learnerId}/recommendations`
  );
  return data;
}

export async function enrollCourseApi(
  learnerId: number,
  courseId: number
): Promise<Enrollment> {
  const { data } = await apiClient.post<Enrollment>(
    `/api/learners/${learnerId}/enrollments`,
    { course_id: courseId }
  );
  return data;
}

export async function updateEnrollmentApi(
  learnerId: number,
  courseId: number,
  payload: UpdateEnrollmentPayload
): Promise<Enrollment> {
  const { data } = await apiClient.put<Enrollment>(
    `/api/learners/${learnerId}/enrollments/${courseId}`,
    payload
  );
  return data;
}

export async function fetchReport(learnerId: number): Promise<LearnerReport> {
  const { data } = await apiClient.get<LearnerReport>(
    `/api/learners/${learnerId}/report`
  );
  return data;
}

export async function loginApi(payload: LoginPayload): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>('/api/auth/login', payload);
  return data;
}

export async function registerApi(
  payload: RegisterPayload
): Promise<AuthResponse> {
  const { data } = await apiClient.post<AuthResponse>(
    '/api/auth/register',
    payload
  );
  return data;
}

export async function fetchMeApi(): Promise<MeResponse> {
  const { data } = await apiClient.get<MeResponse>('/api/auth/me');
  return data;
}

export async function fetchMyLearnerApi(): Promise<Learner> {
  const { data } = await apiClient.get<Learner>('/api/learners/me');
  return data;
}

export async function getRoadmapApi(learnerId: number): Promise<RoadmapResponse> {
  const { data } = await apiClient.get<RoadmapResponse>(
    `/api/learners/${learnerId}/roadmap`
  );
  return data;
}

export async function downloadReportPdfApi(learnerId: number): Promise<Blob> {
  const res = await apiClient.get<Blob>(
    `/api/learners/${learnerId}/report/pdf`,
    { responseType: 'blob' }
  );
  return res.data;
}

export async function getTrainerProfileApi(): Promise<TrainerProfileResponse> {
  const { data } = await apiClient.get<TrainerProfileResponse>(
    '/api/trainer/profile'
  );
  return data;
}

export async function getTrainerQualificationsApi(): Promise<
  TrainerQualification[]
> {
  const { data } = await apiClient.get<TrainerQualification[]>(
    '/api/trainer/qualifications'
  );
  return data;
}

export async function getTrainerCoursesApi(): Promise<TrainerCourse[]> {
  const { data } = await apiClient.get<TrainerCourse[]>('/api/trainer/courses');
  return data;
}

export async function createTrainerCourseApi(
  payload: CourseWritePayload
): Promise<TrainerCourse> {
  const { data } = await apiClient.post<TrainerCourse>(
    '/api/trainer/courses',
    payload
  );
  return data;
}

export async function updateTrainerCourseApi(
  courseId: number,
  payload: CourseWritePayload
): Promise<TrainerCourse> {
  const { data } = await apiClient.put<TrainerCourse>(
    `/api/trainer/courses/${courseId}`,
    payload
  );
  return data;
}

export async function getAssignableCoursesApi(): Promise<AssignableCourse[]> {
  const { data } = await apiClient.get<AssignableCourse[]>(
    '/api/trainer/assignable-courses'
  );
  return data;
}

export async function getTrainerLearnersApi(): Promise<TrainerLearner[]> {
  const { data } = await apiClient.get<TrainerLearner[]>(
    '/api/trainer/learners'
  );
  return data;
}

export async function assignCourseApi(
  learnerId: number,
  courseId: number
): Promise<AssignmentResult> {
  const res = await apiClient.post<AssignmentResult>(
    '/api/trainer/assignments',
    {
      learner_id: learnerId,
      course_id: courseId,
    }
  );
  return { ...res.data, created: res.status === 201 };
}

export async function getAdminOverviewApi(): Promise<AdminOverview> {
  const { data } = await apiClient.get<AdminOverview>('/api/admin/overview');
  return data;
}

export async function getAdminTrainersApi(): Promise<AdminTrainer[]> {
  const { data } = await apiClient.get<AdminTrainer[]>('/api/admin/trainers');
  return data;
}

export async function createAdminTrainerApi(
  payload: AdminTrainerCreatePayload
): Promise<AdminTrainer> {
  const { data } = await apiClient.post<AdminTrainer>(
    '/api/admin/trainers',
    payload
  );
  return data;
}

export async function updateAdminTrainerApi(
  userId: number,
  payload: AdminTrainerUpdatePayload
): Promise<AdminTrainer> {
  const { data } = await apiClient.put<AdminTrainer>(
    `/api/admin/trainers/${userId}`,
    payload
  );
  return data;
}

export async function updateTrainerQualificationApi(
  userId: number,
  skillId: number,
  payload: TrainerQualificationDecisionPayload
): Promise<TrainerQualification> {
  const { data } = await apiClient.put<TrainerQualification>(
    `/api/admin/trainers/${userId}/qualifications/${skillId}`,
    payload
  );
  return data;
}

export async function getAdminLearnersApi(): Promise<AdminLearner[]> {
  const { data } = await apiClient.get<AdminLearner[]>('/api/admin/learners');
  return data;
}

export async function createAdminLearnerApi(
  payload: AdminLearnerCreatePayload
): Promise<AdminLearner> {
  const { data } = await apiClient.post<AdminLearner>(
    '/api/admin/learners',
    payload
  );
  return data;
}

export async function updateAdminLearnerApi(
  learnerId: number,
  payload: AdminLearnerUpdatePayload
): Promise<AdminLearner> {
  const { data } = await apiClient.put<AdminLearner>(
    `/api/admin/learners/${learnerId}`,
    payload
  );
  return data;
}

export async function getAdminCoursesApi(params?: {
  status?: string;
  visible?: string;
}): Promise<AdminCourse[]> {
  const query: Record<string, string> = {};
  if (params?.status) query.status = params.status;
  if (params?.visible) query.visible = params.visible;
  const { data } = await apiClient.get<AdminCourse[]>('/api/admin/courses', {
    params: query,
  });
  return data;
}

export async function setCourseApprovalApi(
  courseId: number,
  payload: CourseApprovalPayload
): Promise<AdminCourse> {
  const { data } = await apiClient.put<AdminCourse>(
    `/api/admin/courses/${courseId}/approval`,
    payload
  );
  return data;
}

export async function setCourseVisibilityApi(
  courseId: number,
  isVisible: boolean
): Promise<AdminCourse> {
  const { data } = await apiClient.put<AdminCourse>(
    `/api/admin/courses/${courseId}/visibility`,
    { is_visible: isVisible }
  );
  return data;
}

export async function getAdminAuditApi(limit = 100): Promise<AdminAuditLog[]> {
  const { data } = await apiClient.get<AdminAuditLog[]>('/api/admin/audit', {
    params: { limit },
  });
  return data;
}

export async function analyzeResumeApi(
  learnerId: number,
  payload: { file?: File; text?: string }
): Promise<ResumeAnalysisResult> {
  const formData = new FormData();
  formData.append('learner_id', String(learnerId));
  if (payload.file) {
    formData.append('file', payload.file);
  } else if (payload.text) {
    formData.append('text', payload.text);
  }
  const { data } = await apiClient.post<ResumeAnalysisResult>(
    '/api/ai/resume/analyze',
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return data;
}

export async function getLatestResumeAnalysisApi(
  learnerId: number
): Promise<LatestResumeAnalysisResponse> {
  const { data } = await apiClient.get<LatestResumeAnalysisResponse>(
    '/api/ai/resume/latest',
    { params: { learner_id: learnerId } }
  );
  return data;
}

export async function getAiLanguagesApi(): Promise<LanguageOption[]> {
  const { data } = await apiClient.get<LanguageOption[]>('/api/ai/languages');
  return data;
}

export async function sendAiChatApi(
  learnerId: number,
  message: string,
  language = 'auto'
): Promise<AiChatResponse> {
  const { data } = await apiClient.post<AiChatResponse>('/api/ai/chat', {
    learner_id: learnerId,
    message,
    language,
  });
  return data;
}

export async function getAiChatHistoryApi(
  learnerId: number,
  limit = 50
): Promise<AiChatMessage[]> {
  const { data } = await apiClient.get<AiChatHistoryResponse>(
    '/api/ai/chat/history',
    { params: { learner_id: learnerId, limit } }
  );
  return data.messages;
}

export async function clearAiChatHistoryApi(
  learnerId: number
): Promise<{ deleted: number }> {
  const { data } = await apiClient.delete<{ deleted: number }>(
    '/api/ai/chat/history',
    { params: { learner_id: learnerId } }
  );
  return data;
}

export async function getCourseQuizApi(
  learnerId: number,
  courseId: number
): Promise<QuizResponse> {
  const { data } = await apiClient.get<QuizResponse>(
    `/api/learners/${learnerId}/courses/${courseId}/quiz`
  );
  return data;
}

export async function submitCourseQuizApi(
  learnerId: number,
  courseId: number,
  answers: number[]
): Promise<QuizSubmitResult> {
  const { data } = await apiClient.post<QuizSubmitResult>(
    `/api/learners/${learnerId}/courses/${courseId}/quiz/submit`,
    { answers }
  );
  return data;
}

export async function getAssessmentAttemptsApi(
  learnerId: number,
  limit = 50
): Promise<AssessmentAttempt[]> {
  const { data } = await apiClient.get<AssessmentAttempt[]>(
    `/api/learners/${learnerId}/assessment-attempts`,
    { params: { limit } }
  );
  return data;
}
