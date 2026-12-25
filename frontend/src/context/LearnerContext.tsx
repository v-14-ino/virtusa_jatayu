import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  INITIAL_ROLES,
  MOCK_COURSES,
  MOCK_SKILLS,
  SEED_LEARNER,
  computeGaps,
  computeRecommendationsV2,
  resolveRoleInCatalog,
} from '../data/mockCatalog';
import type {
  Course,
  CreateLearnerPayload,
  Enrollment,
  Learner,
  LearnerReport,
  LearnerSkill,
  Proficiency,
  ProficiencyInput,
  RecommendationResponse,
  Role,
  RoleRequiredSkill,
  RoleResolveResult,
  Skill,
  SkillAssignment,
  SkillGap,
  UpdateEnrollmentPayload,
} from '../types';

function computeProgressPercent(
  initialGapCount: number,
  currentGapCount: number
): number {
  if (initialGapCount <= 0) {
    return currentGapCount === 0 ? 100 : 0;
  }
  const closed = Math.max(0, initialGapCount - currentGapCount);
  return Math.min(100, Math.round((closed / initialGapCount) * 100));
}

function buildEnrichedEnrollment(
  enrollmentId: number,
  course: Course,
  status: Enrollment['status'],
  assessmentScore: number | null
): Enrollment {
  return {
    enrollment_id: enrollmentId,
    course_id: course.course_id,
    status,
    assessment_score: assessmentScore,
    title: course.title,
    skill_id: course.skill_id,
    skill_name: course.skill_name,
    level: course.level,
    duration_hours: course.duration_hours,
    pass_threshold: course.pass_threshold,
    course_type: course.course_type,
  };
}

interface LearnerContextValue {
  roles: Role[];
  skills: Skill[];
  courses: Course[];
  learners: Learner[];
  learnerId: number | null;
  learner: Learner | null;
  targetRole: Role | null;
  gaps: SkillGap[];
  recommendations: RecommendationResponse;
  recommendationsCapped: RecommendationResponse;
  enrollments: Enrollment[];
  report: LearnerReport | null;
  progressPercent: number;
  loading: boolean;
  error: string | null;
  clearError: () => void;
  loadLearner: (id: number) => Promise<void>;
  createLearner: (payload: CreateLearnerPayload) => Promise<Learner>;
  updateLearnerProfile: (name: string, email: string) => void;
  resolveRole: (roleText: string, dryRun?: boolean) => RoleResolveResult;
  confirmRole: (
    resolved: RoleResolveResult,
    skillsOverride?: RoleRequiredSkill[]
  ) => Promise<Role>;
  setTargetRole: (roleId: number) => Promise<void>;
  updateSkillProficiency: (
    skillId: number,
    proficiency: ProficiencyInput
  ) => Promise<void>;
  updateLearnerSkills: (assignments: SkillAssignment[]) => Promise<void>;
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
  const [roles, setRoles] = useState<Role[]>(INITIAL_ROLES);
  const [skills] = useState<Skill[]>(MOCK_SKILLS);
  const [courses] = useState<Course[]>(MOCK_COURSES);
  const [learners, setLearners] = useState<Learner[]>([SEED_LEARNER]);
  const [learnerId, setLearnerId] = useState<number | null>(
    SEED_LEARNER.learner_id
  );
  const [enrollmentsByLearner, setEnrollmentsByLearner] = useState<
    Record<number, Enrollment[]>
  >({
    [SEED_LEARNER.learner_id]: [],
  });
  const [initialGapCounts, setInitialGapCounts] = useState<
    Record<number, number>
  >({
    [SEED_LEARNER.learner_id]: computeGaps(SEED_LEARNER, INITIAL_ROLES).length,
  });
  const [nextRoleId, setNextRoleId] = useState<number>(
    INITIAL_ROLES.length + 1
  );
  const [nextLearnerId, setNextLearnerId] = useState<number>(2);
  const [nextEnrollmentId, setNextEnrollmentId] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [reportGeneratedAt, setReportGeneratedAt] = useState<string>(() =>
    new Date().toISOString()
  );

  const learner = useMemo(
    () => learners.find((l) => l.learner_id === learnerId) ?? null,
    [learners, learnerId]
  );

  const targetRole = useMemo(
    () =>
      learner
        ? roles.find((r) => r.role_id === learner.target_role_id) ?? null
        : null,
    [learner, roles]
  );

  const gaps = useMemo(() => computeGaps(learner, roles), [learner, roles]);

  const recommendations = useMemo<RecommendationResponse>(
    () => computeRecommendationsV2(learner, roles, gaps, courses),
    [learner, roles, gaps, courses]
  );

  const recommendationsCapped = useMemo<RecommendationResponse>(
    () => computeRecommendationsV2(learner, roles, gaps, courses, 10),
    [learner, roles, gaps, courses]
  );

  const enrollments = useMemo(
    () => (learnerId !== null ? enrollmentsByLearner[learnerId] ?? [] : []),
    [enrollmentsByLearner, learnerId]
  );

  const progressPercent = useMemo(() => {
    if (learnerId === null) return 0;
    const initialCount = initialGapCounts[learnerId] ?? gaps.length;
    return computeProgressPercent(initialCount, gaps.length);
  }, [learnerId, initialGapCounts, gaps.length]);

  const report = useMemo<LearnerReport | null>(() => {
    if (!learner) return null;
    return {
      learner,
      current_skills: learner.current_skills,
      gaps,
      recommendations,
      enrollments,
      progress_percent: progressPercent,
      generated_at: reportGeneratedAt,
    };
  }, [
    learner,
    gaps,
    recommendations,
    enrollments,
    progressPercent,
    reportGeneratedAt,
  ]);

  const clearError = useCallback(() => setError(null), []);

  const loadLearner = useCallback(
    async (id: number) => {
      setLoading(true);
      setError(null);
      try {
        const found = learners.find((l) => l.learner_id === id);
        if (!found) {
          throw new Error(`Learner #${id} not found.`);
        }
        setLearnerId(found.learner_id);
        setReportGeneratedAt(new Date().toISOString());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to load learner.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [learners]
  );

  const createLearner = useCallback(
    async (payload: CreateLearnerPayload): Promise<Learner> => {
      setLoading(true);
      setError(null);
      try {
        const trimmedName = payload.name.trim();
        const trimmedEmail = payload.email.trim().toLowerCase();
        if (!trimmedName || !trimmedEmail) {
          throw new Error('Name and email are required.');
        }
        if (learners.some((l) => l.email?.toLowerCase() === trimmedEmail)) {
          throw new Error('A learner with this email already exists.');
        }
        const role = roles.find((r) => r.role_id === payload.target_role_id);
        if (!role) {
          throw new Error('Selected target role does not exist.');
        }

        const newLearner: Learner = {
          learner_id: nextLearnerId,
          name: trimmedName,
          email: trimmedEmail,
          target_role_id: role.role_id,
          target_role: role.role_name,
          current_skills: [],
        };

        setNextLearnerId((prev) => prev + 1);
        setLearners((prev) => [...prev, newLearner]);
        setEnrollmentsByLearner((prev) => ({
          ...prev,
          [newLearner.learner_id]: [],
        }));
        setInitialGapCounts((prev) => ({
          ...prev,
          [newLearner.learner_id]: computeGaps(newLearner, roles).length,
        }));
        setLearnerId(newLearner.learner_id);
        setReportGeneratedAt(new Date().toISOString());
        return newLearner;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to create learner.';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [learners, roles, nextLearnerId]
  );

  const updateLearnerProfile = useCallback(
    (name: string, email: string) => {
      if (learnerId === null) return;
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();
      if (!trimmedName) return;
      setLearners((prev) =>
        prev.map((l) =>
          l.learner_id === learnerId
            ? { ...l, name: trimmedName, email: trimmedEmail }
            : l
        )
      );
      setReportGeneratedAt(new Date().toISOString());
    },
    [learnerId]
  );

  const resolveRole = useCallback(
    (roleText: string, dryRun = true): RoleResolveResult => {
      const result = resolveRoleInCatalog(roleText, roles);
      if (
        !dryRun &&
        result.role_id === null &&
        result.match_type === 'inferred' &&
        result.required_skills.length >= 2
      ) {
        const createdRole: Role = {
          role_id: nextRoleId,
          role_name: result.role_name,
          category: 'Custom',
          aliases: [],
          required_skills: result.required_skills,
          is_custom: true,
        };
        setNextRoleId((prev) => prev + 1);
        setRoles((prev) => [...prev, createdRole]);
        return { ...result, role_id: createdRole.role_id };
      }
      return result;
    },
    [roles, nextRoleId]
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
        const role = roles.find((r) => r.role_id === roleId);
        if (!role) {
          throw new Error('Selected target role does not exist.');
        }
        const current = learners.find((l) => l.learner_id === learnerId);
        if (!current) {
          throw new Error('Active learner not found.');
        }
        const updated: Learner = {
          ...current,
          target_role_id: role.role_id,
          target_role: role.role_name,
        };
        setLearners((prev) =>
          prev.map((l) => (l.learner_id === learnerId ? updated : l))
        );
        setInitialGapCounts((prev) => ({
          ...prev,
          [learnerId]: computeGaps(updated, roles).length,
        }));
        setReportGeneratedAt(new Date().toISOString());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update target role.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, learners, roles]
  );

  const confirmRole = useCallback(
    async (
      resolved: RoleResolveResult,
      skillsOverride?: RoleRequiredSkill[]
    ): Promise<Role> => {
      if (learnerId === null) {
        const err = new Error('Load or create a learner first.');
        setError(err.message);
        throw err;
      }
      setLoading(true);
      setError(null);
      try {
        const current = learners.find((l) => l.learner_id === learnerId);
        if (!current) {
          throw new Error('Active learner not found.');
        }

        let target: Role;
        let nextRolesList = roles;

        if (resolved.role_id !== null && !skillsOverride) {
          const existing = roles.find((r) => r.role_id === resolved.role_id);
          if (!existing) {
            throw new Error('Matched role could not be found.');
          }
          target = existing;
        } else {
          const effectiveSkills = skillsOverride ?? resolved.required_skills;
          if (effectiveSkills.length === 0) {
            throw new Error('Select at least one required skill for this role.');
          }
          const matchingExisting = roles.find(
            (r) =>
              r.role_name.toLowerCase() === resolved.role_name.toLowerCase()
          );
          if (matchingExisting && !matchingExisting.is_custom) {
            target = matchingExisting;
          } else {
            const newId = matchingExisting
              ? matchingExisting.role_id
              : nextRoleId;
            target = {
              role_id: newId,
              role_name: resolved.role_name,
              category: resolved.category || 'Custom',
              aliases: [],
              required_skills: effectiveSkills,
              is_custom: true,
            };
            if (matchingExisting) {
              nextRolesList = roles.map((r) => (r.role_id === newId ? target : r));
            } else {
              nextRolesList = [...roles, target];
              setNextRoleId((prev) => prev + 1);
            }
            setRoles(nextRolesList);
          }
        }

        const updatedLearner: Learner = {
          ...current,
          target_role_id: target.role_id,
          target_role: target.role_name,
        };
        setLearners((prev) =>
          prev.map((l) => (l.learner_id === learnerId ? updatedLearner : l))
        );
        setInitialGapCounts((prev) => ({
          ...prev,
          [learnerId]: computeGaps(updatedLearner, nextRolesList).length,
        }));
        setReportGeneratedAt(new Date().toISOString());
        return target;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to confirm role.';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [learnerId, learners, roles, nextRoleId]
  );

  const updateSkillProficiency = useCallback(
    async (skillId: number, proficiency: ProficiencyInput) => {
      if (learnerId === null) {
        setError('Load or create a learner first.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const current = learners.find((l) => l.learner_id === learnerId);
        if (!current) {
          throw new Error('Active learner not found.');
        }
        const catalogSkill = skills.find((s) => s.skill_id === skillId);
        if (!catalogSkill) {
          throw new Error(`Skill #${skillId} does not exist.`);
        }

        let nextSkills: LearnerSkill[];
        if (proficiency === 'None') {
          nextSkills = current.current_skills.filter(
            (s) => s.skill_id !== skillId
          );
        } else {
          const exists = current.current_skills.some(
            (s) => s.skill_id === skillId
          );
          nextSkills = exists
            ? current.current_skills.map((s) =>
                s.skill_id === skillId
                  ? {
                      ...s,
                      proficiency,
                      verified: s.proficiency === proficiency ? s.verified : false,
                    }
                  : s
              )
            : [
                ...current.current_skills,
                {
                  skill_id: skillId,
                  skill_name: catalogSkill.skill_name,
                  proficiency,
                  verified: false,
                },
              ];
        }

        const updated: Learner = {
          ...current,
          current_skills: nextSkills,
        };
        setLearners((prev) =>
          prev.map((l) => (l.learner_id === learnerId ? updated : l))
        );
        setInitialGapCounts((prev) => ({
          ...prev,
          [learnerId]: computeGaps(updated, roles).length,
        }));
        setReportGeneratedAt(new Date().toISOString());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update skill.';
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [learnerId, learners, skills, roles]
  );

  const updateLearnerSkills = useCallback(
    async (assignments: SkillAssignment[]) => {
      if (learnerId === null) {
        setError('Load or create a learner first.');
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const current = learners.find((l) => l.learner_id === learnerId);
        if (!current) {
          throw new Error('Active learner not found.');
        }
        const existingMap = new Map<number, LearnerSkill>(
          current.current_skills.map((s) => [s.skill_id, s])
        );
        const deduped = new Map<number, Proficiency>();
        for (const item of assignments) {
          deduped.set(item.skill_id, item.proficiency);
        }

        const updatedSkills: LearnerSkill[] = [];
        for (const [skillId, proficiency] of deduped.entries()) {
          const catalogSkill = skills.find((s) => s.skill_id === skillId);
          if (!catalogSkill) {
            throw new Error(`Skill #${skillId} does not exist.`);
          }
          const prevSkill = existingMap.get(skillId);
          updatedSkills.push({
            skill_id: skillId,
            skill_name: catalogSkill.skill_name,
            proficiency,
            verified:
              prevSkill && prevSkill.proficiency === proficiency
                ? prevSkill.verified
                : false,
          });
        }

        const updated: Learner = {
          ...current,
          current_skills: updatedSkills,
        };
        setLearners((prev) =>
          prev.map((l) => (l.learner_id === learnerId ? updated : l))
        );
        setInitialGapCounts((prev) => ({
          ...prev,
          [learnerId]: computeGaps(updated, roles).length,
        }));
        setReportGeneratedAt(new Date().toISOString());
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to save skills.';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [learnerId, learners, skills, roles]
  );

  const enrollCourse = useCallback(
    async (courseId: number): Promise<Enrollment> => {
      if (learnerId === null) {
        const err = new Error('Load or create a learner first.');
        setError(err.message);
        throw err;
      }
      setLoading(true);
      setError(null);
      try {
        const course = courses.find((c) => c.course_id === courseId);
        if (!course) {
          throw new Error(`Course #${courseId} not found.`);
        }
        const existingList = enrollmentsByLearner[learnerId] ?? [];
        const duplicate = existingList.find((e) => e.course_id === courseId);
        if (duplicate) {
          throw new Error('Learner is already enrolled in this course.');
        }
        const newEnrollment = buildEnrichedEnrollment(
          nextEnrollmentId,
          course,
          'Not Started',
          null
        );
        setNextEnrollmentId((prev) => prev + 1);
        setEnrollmentsByLearner((prev) => ({
          ...prev,
          [learnerId]: [...(prev[learnerId] ?? []), newEnrollment],
        }));
        setReportGeneratedAt(new Date().toISOString());
        return newEnrollment;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to enroll in course.';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [learnerId, courses, enrollmentsByLearner, nextEnrollmentId]
  );

  const updateEnrollment = useCallback(
    async (
      courseId: number,
      payload: UpdateEnrollmentPayload
    ): Promise<Enrollment> => {
      if (learnerId === null) {
        const err = new Error('Load or create a learner first.');
        setError(err.message);
        throw err;
      }
      setLoading(true);
      setError(null);
      try {
        const course = courses.find((c) => c.course_id === courseId);
        if (!course) {
          throw new Error(`Course #${courseId} not found.`);
        }
        const existingList = enrollmentsByLearner[learnerId] ?? [];
        const target = existingList.find((e) => e.course_id === courseId);
        if (!target) {
          throw new Error('Enrollment not found for this course.');
        }
        if (
          payload.assessment_score !== null &&
          (payload.assessment_score < 0 || payload.assessment_score > 100)
        ) {
          throw new Error('Assessment score must be between 0 and 100.');
        }

        const updatedEnrollment: Enrollment = {
          ...target,
          status: payload.status,
          assessment_score: payload.assessment_score,
        };

        setEnrollmentsByLearner((prev) => ({
          ...prev,
          [learnerId]: (prev[learnerId] ?? []).map((e) =>
            e.course_id === courseId ? updatedEnrollment : e
          ),
        }));

        if (
          payload.status === 'Completed' &&
          payload.assessment_score !== null &&
          payload.assessment_score >= course.pass_threshold
        ) {
          setLearners((prev) =>
            prev.map((l) => {
              if (l.learner_id !== learnerId) return l;
              const exists = l.current_skills.some(
                (s) => s.skill_id === course.skill_id
              );
              const nextSkills: LearnerSkill[] = exists
                ? l.current_skills.map((s) =>
                    s.skill_id === course.skill_id
                      ? {
                          ...s,
                          proficiency: course.level,
                          verified: true,
                        }
                      : s
                  )
                : [
                    ...l.current_skills,
                    {
                      skill_id: course.skill_id,
                      skill_name: course.skill_name,
                      proficiency: course.level,
                      verified: true,
                    },
                  ];
              return { ...l, current_skills: nextSkills };
            })
          );
        }

        setReportGeneratedAt(new Date().toISOString());
        return updatedEnrollment;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to update enrollment.';
        setError(message);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [learnerId, courses, enrollmentsByLearner]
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
    setLoading(true);
    setError(null);
    try {
      setReportGeneratedAt(new Date().toISOString());
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo<LearnerContextValue>(
    () => ({
      roles,
      skills,
      courses,
      learners,
      learnerId,
      learner,
      targetRole,
      gaps,
      recommendations,
      recommendationsCapped,
      enrollments,
      report,
      progressPercent,
      loading,
      error,
      clearError,
      loadLearner,
      createLearner,
      updateLearnerProfile,
      resolveRole,
      confirmRole,
      setTargetRole,
      updateSkillProficiency,
      updateLearnerSkills,
      enrollCourse,
      updateEnrollment,
      completeCourse,
      refreshReport,
    }),
    [
      roles,
      skills,
      courses,
      learners,
      learnerId,
      learner,
      targetRole,
      gaps,
      recommendations,
      recommendationsCapped,
      enrollments,
      report,
      progressPercent,
      loading,
      error,
      clearError,
      loadLearner,
      createLearner,
      updateLearnerProfile,
      resolveRole,
      confirmRole,
      setTargetRole,
      updateSkillProficiency,
      updateLearnerSkills,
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
