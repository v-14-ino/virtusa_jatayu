import axios from 'axios';
import type {
  ApiErrorBody,
  AuthResponse,
  CreateLearnerPayload,
  CreateLearnerResponse,
  Enrollment,
  GapsResponse,
  HealthResponse,
  Learner,
  LearnerReport,
  LoginPayload,
  MeResponse,
  RecommendationResponse,
  RegisterPayload,
  RoadmapResponse,
  Role,
  RoleResolveResult,
  Skill,
  SkillAssignment,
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
