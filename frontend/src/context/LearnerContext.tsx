import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  createLearnerApi,
  enrollCourseApi,
  extractApiErrorMessage,
  fetchGaps,
  fetchLearner,
  fetchMyLearnerApi,
  fetchRecommendations,
  fetchReport,
  fetchRoleById,
  fetchRoles,
  fetchSkills,
  isNotFoundError,
  resolveRoleApi,
  updateEnrollmentApi,
  updateLearnerSkillsApi,
  updateTargetRoleApi,
} from '../api/client';
import { useAuth } from './AuthContext';
import type {
  CreateLearnerPayload,
  Enrollment,
  Learner,
  LearnerReport,
  ProficiencyInput,
  RecommendationResponse,
  Role,
  RoleResolveResult,
  Skill,
  SkillAssignment,
  SkillGap,
  UpdateEnrollmentPayload,
} from '../types';

const EMPTY_RECS: RecommendationResponse = {
  learner_id: 0,
  target_role: null,
  gap_recommendations: [],
  additional_courses: [],
};

interface LearnerContextValue {
  roles: Role[];
  skills: Skill[];
  learnerId: number | null;
  learner: Learner | null;
  targetRole: Role | null;
  gaps: SkillGap[];
  recommendations: RecommendationResponse;
  enrollments: Enrollment[];
  report: LearnerReport | null;
  progressPercent: number;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  searchRoles: (query: string) => Promise<Role[]>;
  loadLearner: (id: number) => Promise<void>;
  createLearner: (payload: CreateLearnerPayload) => Promise<Learner>;
  resolveRole: (
    roleText: string,
    dryRun?: boolean,
    manualSkillIds?: number[]
  ) => Promise<RoleResolveResult>;
  confirmRole: (
    resolved: RoleResolveResult,
    manualSkillIds?: number[]
  ) => Promise<Role>;
  setTargetRole: (roleId: number) => Promise<void>;
  updateSkillProficiency: (
    skillId: number,
    proficiency: ProficiencyInput
  ) => Promise<void>;
  updateSkills: (assignments: SkillAssignment[]) => Promise<void>;
  enrollCourse: (courseId: number) => Promise<Enrollment>;
  updateEnrollment: (
    courseId: number,
    payload: UpdateEnrollmentPayload
  ) => Promise<Enrollment>;
  completeCourse: (courseId: number, score: number) => Promise<Enrollment>;
  refreshReport: () => Promise<void>;
}

const LearnerContext = createContext<LearnerContextValue | undefined>(undefined);

export function LearnerProvider({ children }: { children: ReactNode }) {
  const { user, authLearnerId, authLoading } = useAuth();

  const [roles, setRoles] = useState<Role[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [learnerId, setLearnerId] = useState<number | null>(null);
  const [learner, setLearner] = useState<Learner | null>(null);
  const [targetRole, setTargetRoleState] = useState<Role | null>(null);
  const [gaps, setGaps] = useState<SkillGap[]>([]);
  const [recommendations, setRecommendations] =
    useState<RecommendationResponse>(EMPTY_RECS);
  const [report, setReport] = useState<LearnerReport | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const resetLearnerState = useCallback(() => {
    setLearnerId(null);
    setLearner(null);
    setTargetRoleState(null);
    setGaps([]);
    setRecommendations(EMPTY_RECS);
    setReport(null);
  }, []);

  const refreshLearnerBundle = useCallback(async (id: number) => {
    const learnerData = await fetchLearner(id);
    const [gapsData, recsData, reportData, roleData] = await Promise.all([
      fetchGaps(id),
      fetchRecommendations(id),
      fetchReport(id),
      learnerData.target_role_id !== null
        ? fetchRoleById(learnerData.target_role_id)
        : Promise.resolve(null),
    ]);

    setLearnerId(learnerData.learner_id);
    setLearner(learnerData);
    setGaps(gapsData.gaps);
    setRecommendations(recsData);
    setReport(reportData);
    setTargetRoleState(roleData);
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      resetLearnerState();
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    const bootstrap = async () => {
      setLoading(true);
      setError(null);
      try {
        const [skillsData, rolesData] = await Promise.all([
          fetchSkills(),
          fetchRoles(undefined, 20),
        ]);
        if (!active) return;
        setSkills(skillsData);
        setRoles(rolesData);

        let targetLearnerId: number | null = authLearnerId;
        if (targetLearnerId === null && user.role === 'learner') {
          try {
            const mine = await fetchMyLearnerApi();
            targetLearnerId = mine.learner_id;
          } catch (err) {
            if (!isNotFoundError(err)) throw err;
          }
        }
        if (targetLearnerId === null && user.role !== 'learner') {
          targetLearnerId = 1;
        }

        if (targetLearnerId !== null) {
          try {
            await refreshLearnerBundle(targetLearnerId);
          } catch (err) {
            if (!active) return;
            if (isNotFoundError(err)) {
              resetLearnerState();
            } else {
              throw err;
            }
          }
        } else {
          resetLearnerState();
        }
      } catch (err) {
        if (!active) return;
        setError(extractApiErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    };

    void bootstrap();
    return () => {
      active = false;
    };
  }, [user, authLearnerId, authLoading, refreshLearnerBundle, resetLearnerState]);

  const searchRoles = useCallback(async (query: string): Promise<Role[]> => {
    return fetchRoles(query, 20);
  }, []);

  const loadLearner = useCallback(
    async (id: number) => {
      setLoading(true);
      setError(null);
      try {
        await refreshLearnerBundle(id);
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [refreshLearnerBundle]
  );

  const createLearner = useCallback(
    async (payload: CreateLearnerPayload): Promise<Learner> => {
      setLoading(true);
      setError(null);
      try {
        const created = await createLearnerApi(payload);
        await refreshLearnerBundle(created.learner_id);
        return await fetchLearner(created.learner_id);
      } catch (err) {
        const message = extractApiErrorMessage(err);
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [refreshLearnerBundle]
  );

  const resolveRole = useCallback(
    async (
      roleText: string,
      dryRun = true,
      manualSkillIds: number[] = []
    ): Promise<RoleResolveResult> => {
      return resolveRoleApi(roleText, dryRun, manualSkillIds);
    },
    []
  );

  const setTargetRole = useCallback(
    async (roleId: number) => {
      if (learnerId === null) {
        setError('Load or create a learner first.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        await updateTargetRoleApi(learnerId, roleId);
        await refreshLearnerBundle(learnerId);
      } catch (err) {
        setError(extractApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [learnerId, refreshLearnerBundle]
  );

  const confirmRole = useCallback(
    async (
      resolved: RoleResolveResult,
      manualSkillIds?: number[]
    ): Promise<Role> => {
      if (learnerId === null) {
        const message = 'Load or create a learner first.';
        setError(message);
        throw new Error(message);
      }
      setLoading(true);
      setError(null);
      try {
        let finalRoleId = resolved.role.role_id;
        if (
          finalRoleId === null ||
          (manualSkillIds && manualSkillIds.length > 0)
        ) {
          const persisted = await resolveRoleApi(
            resolved.role.role_name,
            false,
            manualSkillIds ?? resolved.role.required_skills.map((s) => s.skill_id)
          );
          finalRoleId = persisted.role.role_id;
        }
        if (finalRoleId === null) {
          throw new Error('Could not persist the selected role.');
        }

        await updateTargetRoleApi(learnerId, finalRoleId);
        const roleObj = await fetchRoleById(finalRoleId);
        setRoles((prev) =>
          prev.some((r) => r.role_id === roleObj.role_id)
            ? prev
            : [...prev, roleObj]
        );
        await refreshLearnerBundle(learnerId);
        return roleObj;
      } catch (err) {
        const message = extractApiErrorMessage(err);
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, refreshLearnerBundle]
  );

  const updateSkills = useCallback(
    async (assignments: SkillAssignment[]) => {
      if (learnerId === null) {
        setError('Load or create a learner first.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        await updateLearnerSkillsApi(learnerId, assignments);
        await refreshLearnerBundle(learnerId);
      } catch (err) {
        const message = extractApiErrorMessage(err);
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, refreshLearnerBundle]
  );

  const updateSkillProficiency = useCallback(
    async (skillId: number, proficiency: ProficiencyInput) => {
      if (!learner) {
        setError('Load or create a learner first.');
        return;
      }
      const nextAssignments: SkillAssignment[] = [];
      let handled = false;
      for (const s of learner.current_skills) {
        if (s.skill_id === skillId) {
          handled = true;
          if (proficiency !== 'None') {
            nextAssignments.push({ skill_id: skillId, proficiency });
          }
        } else {
          nextAssignments.push({
            skill_id: s.skill_id,
            proficiency: s.proficiency,
          });
        }
      }
      if (!handled && proficiency !== 'None') {
        nextAssignments.push({ skill_id: skillId, proficiency });
      }
      await updateSkills(nextAssignments);
    },
    [learner, updateSkills]
  );

  const enrollCourse = useCallback(
    async (courseId: number): Promise<Enrollment> => {
      if (learnerId === null) {
        const message = 'Load or create a learner first.';
        setError(message);
        throw new Error(message);
      }
      setLoading(true);
      setError(null);
      try {
        const enrollment = await enrollCourseApi(learnerId, courseId);
        await refreshLearnerBundle(learnerId);
        return enrollment;
      } catch (err) {
        const message = extractApiErrorMessage(err);
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, refreshLearnerBundle]
  );

  const updateEnrollment = useCallback(
    async (
      courseId: number,
      payload: UpdateEnrollmentPayload
    ): Promise<Enrollment> => {
      if (learnerId === null) {
        const message = 'Load or create a learner first.';
        setError(message);
        throw new Error(message);
      }
      setLoading(true);
      setError(null);
      try {
        const updated = await updateEnrollmentApi(learnerId, courseId, payload);
        await refreshLearnerBundle(learnerId);
        return updated;
      } catch (err) {
        const message = extractApiErrorMessage(err);
        setError(message);
        throw new Error(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, refreshLearnerBundle]
  );

  const completeCourse = useCallback(
    async (courseId: number, score: number): Promise<Enrollment> =>
      updateEnrollment(courseId, {
        status: 'Completed',
        assessment_score: score,
      }),
    [updateEnrollment]
  );

  const refreshReport = useCallback(async () => {
    if (learnerId === null) return;
    setLoading(true);
    setError(null);
    try {
      await refreshLearnerBundle(learnerId);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [learnerId, refreshLearnerBundle]);

  const enrollments = useMemo(() => report?.enrollments ?? [], [report]);
  const progressPercent = report?.progress_percent ?? 0;

  const value = useMemo<LearnerContextValue>(
    () => ({
      roles,
      skills,
      learnerId,
      learner,
      targetRole,
      gaps,
      recommendations,
      enrollments,
      report,
      progressPercent,
      loading,
      error,
      clearError,
      searchRoles,
      loadLearner,
      createLearner,
      resolveRole,
      confirmRole,
      setTargetRole,
      updateSkillProficiency,
      updateSkills,
      enrollCourse,
      updateEnrollment,
      completeCourse,
      refreshReport,
    }),
    [
      roles,
      skills,
      learnerId,
      learner,
      targetRole,
      gaps,
      recommendations,
      enrollments,
      report,
      progressPercent,
      loading,
      error,
      clearError,
      searchRoles,
      loadLearner,
      createLearner,
      resolveRole,
      confirmRole,
      setTargetRole,
      updateSkillProficiency,
      updateSkills,
      enrollCourse,
      updateEnrollment,
      completeCourse,
      refreshReport,
    ]
  );

  return (
    <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>
  );
}

export function useLearner(): LearnerContextValue {
  const ctx = useContext(LearnerContext);
  if (!ctx) {
    throw new Error('useLearner must be used within a LearnerProvider.');
  }
  return ctx;
}
