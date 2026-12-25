import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  RefreshCw,
  ShieldCheck,
  Target,
  User,
} from 'lucide-react';
import { useLearner } from '../context/LearnerContext';
import { useToast } from '../components/Toast';
import { RoleSelector } from '../components/RoleSelector';
import { CourseCard } from '../components/CourseCard';
import { SkillTag } from '../components/SkillTag';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import type { ProficiencyInput, RoleResolveResult } from '../types';

const PROFICIENCY_OPTIONS: ProficiencyInput[] = [
  'None',
  'Beginner',
  'Intermediate',
  'Advanced',
];

function ReadinessRing({ percent, hasRole }: { percent: number; hasRole: boolean }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const clamped = hasRole ? Math.max(0, Math.min(100, Math.round(percent))) : 0;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg className="h-14 w-14 -rotate-90" viewBox="0 0 56 56" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="5"
        />
        {hasRole && (
          <circle
            cx="28"
            cy="28"
            r={radius}
            fill="none"
            stroke={clamped === 100 ? '#10b981' : '#4f46e5'}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500 ease-out"
          />
        )}
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-slate-900">
        {hasRole ? `${clamped}%` : '—'}
      </span>
    </div>
  );
}

export function ProfilePage() {
  const toast = useToast();
  const {
    roles,
    skills,
    learner,
    targetRole,
    gaps,
    recommendations,
    enrollments,
    loading,
    error,
    clearError,
    searchRoles,
    resolveRole,
    confirmRole,
    updateSkillProficiency,
    enrollCourse,
    refreshReport,
  } = useLearner();

  const [enrollingCourseId, setEnrollingCourseId] = useState<number | null>(null);
  const [savingSkillId, setSavingSkillId] = useState<number | null>(null);

  const handleConfirmRole = async (
    resolved: RoleResolveResult,
    manualSkillIds?: number[]
  ) => {
    clearError();
    try {
      const confirmed = await confirmRole(resolved, manualSkillIds);
      toast.success(
        `Target role set to "${confirmed.role_name}" (${confirmed.required_skills.length} required skills).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Could not update target role.'
      );
    }
  };

  const handleSkillChange = async (
    skillId: number,
    skillName: string,
    proficiency: ProficiencyInput
  ) => {
    clearError();
    setSavingSkillId(skillId);
    try {
      await updateSkillProficiency(skillId, proficiency);
      toast.success(`Saved ${skillName} as ${proficiency}.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to update ${skillName}.`
      );
    } finally {
      setSavingSkillId(null);
    }
  };

  const handleEnroll = async (courseId: number, title: string) => {
    clearError();
    setEnrollingCourseId(courseId);
    try {
      await enrollCourse(courseId);
      toast.success(`Enrolled in "${title}".`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : `Failed to enroll in "${title}".`
      );
    } finally {
      setEnrollingCourseId(null);
    }
  };

  const requiredCount = targetRole?.required_skills.length ?? 0;
  const hasRoleWithSkills = targetRole !== null && requiredCount > 0;
  const metCount = hasRoleWithSkills
    ? Math.max(0, requiredCount - gaps.length)
    : 0;
  const readinessPercent = hasRoleWithSkills
    ? Math.round((metCount / requiredCount) * 100)
    : 0;
  const verifiedCount = useMemo(
    () => (learner?.current_skills ?? []).filter((s) => s.verified).length,
    [learner]
  );

  const relatedCourses = recommendations.additional_courses.filter(
    (c) => c.relation === 'role_related'
  );
  const otherCourses = recommendations.additional_courses.filter(
    (c) => c.relation === 'other'
  );

  if (loading && !learner) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-80 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
        </div>
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SkeletonCard lines={4} />
          </div>
          <div className="lg:col-span-7">
            <SkeletonCard lines={5} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {learner?.name ?? 'Learner Profile'}
            </h1>
            {targetRole ? (
              <span className="lms-badge border-indigo-200 bg-indigo-50 text-indigo-700">
                {targetRole.role_name}
              </span>
            ) : (
              <span className="lms-badge border-slate-200 bg-slate-100 text-slate-600">
                No role selected
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {learner?.email ??
              'Select a seeded or custom target role and benchmark your required skills.'}
          </p>
        </div>

        {learner && targetRole && (
          <Link to="/gaps" className="lms-btn-primary">
            <span>Analyze Skill Gaps</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      {error && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{error}</span>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshReport()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={clearError}
              className="text-xs font-semibold text-rose-700 underline hover:text-rose-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {!learner ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <User className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            No learner profile is loaded yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Try refreshing or signing in with a learner account.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lms-card flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Readiness
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {hasRoleWithSkills ? `${readinessPercent}%` : '—'}
                </p>
                <p className="text-[11px] text-slate-500">
                  {hasRoleWithSkills ? `${metCount} of ${requiredCount} met` : 'Select a role'}
                </p>
              </div>
              <ReadinessRing percent={readinessPercent} hasRole={hasRoleWithSkills} />
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Skills Met
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                  {hasRoleWithSkills ? metCount : '—'}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Open Gaps
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700">
                  {hasRoleWithSkills ? gaps.length : '—'}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Target className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Verified Skills
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                  {verifiedCount}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <section className="lms-card space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 to-sky-500 text-sm font-bold text-white shadow-sm">
                      {learner.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-slate-900">
                        {learner.name}
                      </h2>
                      <p className="truncate text-xs text-slate-500">
                        {learner.email ?? 'No email on file'}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-slate-600">
                    #{learner.learner_id}
                  </span>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <RoleSelector
                    key={targetRole?.role_id ?? 'unassigned'}
                    initialRoles={roles}
                    skills={skills}
                    currentRole={targetRole}
                    searchRoles={searchRoles}
                    resolveRole={resolveRole}
                    onConfirmRole={(resolved, manualSkillIds) => {
                      void handleConfirmRole(resolved, manualSkillIds);
                    }}
                    disabled={loading}
                  />
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>Confirmed role:</span>
                    {targetRole ? (
                      <>
                        <span className="lms-badge border-indigo-200 bg-indigo-50 text-indigo-800">
                          {targetRole.role_name}
                        </span>
                        {targetRole.is_custom ? (
                          <span className="lms-badge border-amber-200 bg-amber-50 text-amber-800">
                            Custom
                          </span>
                        ) : (
                          targetRole.category && (
                            <span className="lms-badge border-slate-200 bg-slate-100 text-slate-600">
                              {targetRole.category}
                            </span>
                          )
                        )}
                      </>
                    ) : (
                      <span className="lms-badge border-slate-200 bg-slate-100 text-slate-600">
                        Not selected yet
                      </span>
                    )}
                  </div>
                </div>
              </section>
            </div>

            <div className="lg:col-span-7">
              {!targetRole ? (
                <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-8 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm ring-1 ring-indigo-100">
                    <Compass className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-base font-semibold text-indigo-950">
                    Choose a target role to continue
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-slate-600">
                    Search the catalog or enter a custom role on the left to inspect required skills, gaps, and course recommendations.
                  </p>
                </div>
              ) : (
                <section className="lms-card h-full">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        Skills required for {targetRole.role_name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Showing the {targetRole.required_skills.length} required skill
                        {targetRole.required_skills.length === 1 ? '' : 's'} for this role.
                      </p>
                    </div>
                    <Link
                      to="/gaps"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      <span>View Gaps</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  {targetRole.required_skills.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                      This role currently has no required skills configured.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {targetRole.required_skills.map((req) => {
                        const existing = learner.current_skills.find(
                          (s) => s.skill_id === req.skill_id
                        );
                        const isGap = gaps.some((g) => g.skill_id === req.skill_id);
                        const value: ProficiencyInput = existing
                          ? existing.proficiency
                          : 'None';

                        return (
                          <div
                            key={req.skill_id}
                            className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {req.skill_name}
                                </span>
                                <SkillTag
                                  name={`Req: ${req.required_proficiency}`}
                                  variant="neutral"
                                />
                                {existing?.verified && (
                                  <SkillTag name="Verified" verified />
                                )}
                              </div>
                              <p
                                className={`text-[11px] font-semibold ${
                                  isGap ? 'text-rose-600' : 'text-emerald-600'
                                }`}
                              >
                                {isGap ? 'Gap — needs upskilling' : 'Met'}
                              </p>
                            </div>

                            <select
                              aria-label={`Your proficiency for ${req.skill_name}`}
                              value={value}
                              disabled={loading || savingSkillId === req.skill_id}
                              onChange={(e) =>
                                void handleSkillChange(
                                  req.skill_id,
                                  req.skill_name,
                                  e.target.value as ProficiencyInput
                                )
                              }
                              className="lms-input w-auto min-w-[136px] py-1.5 text-xs font-medium"
                            >
                              {PROFICIENCY_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>

          {targetRole && (
            <section className="lms-card space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                    <BookOpen className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Additional courses
                    </h2>
                    <p className="text-xs text-slate-500">
                      Deepen strengths related to {targetRole.role_name} or explore cross-functional electives.
                    </p>
                  </div>
                </div>
                <Link
                  to="/recommendations"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  All recommendations &rarr;
                </Link>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Related to {targetRole.role_name}
                  </h3>
                  <span className="lms-badge border-emerald-200 bg-emerald-50 text-emerald-700 tabular-nums">
                    {relatedCourses.length} course
                    {relatedCourses.length === 1 ? '' : 's'}
                  </span>
                </div>
                {relatedCourses.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                    Meet a required skill above to unlock related courses for {targetRole.role_name}.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {relatedCourses.map((course) => {
                      const enrollment = enrollments.find(
                        (e) => e.course_id === course.course_id
                      );
                      return (
                        <CourseCard
                          key={course.course_id}
                          course={{
                            course_id: course.course_id,
                            title: course.title,
                            level: course.level,
                            duration_hours: course.duration_hours,
                          }}
                          skillName={course.skill_name}
                          relationBadge="related"
                          enrollment={enrollment}
                          loading={enrollingCourseId === course.course_id}
                          disabled={loading}
                          onEnroll={(id) => void handleEnroll(id, course.title)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-slate-100 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-800">
                    Other / Elective courses
                  </h3>
                  <span className="lms-badge border-slate-200 bg-slate-100 text-slate-700 tabular-nums">
                    {otherCourses.length} shown
                  </span>
                </div>
                {otherCourses.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs text-slate-500">
                    No elective courses available right now.
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {otherCourses.map((course) => {
                      const enrollment = enrollments.find(
                        (e) => e.course_id === course.course_id
                      );
                      return (
                        <CourseCard
                          key={course.course_id}
                          course={{
                            course_id: course.course_id,
                            title: course.title,
                            level: course.level,
                            duration_hours: course.duration_hours,
                          }}
                          skillName={course.skill_name}
                          relationBadge="elective"
                          enrollment={enrollment}
                          loading={enrollingCourseId === course.course_id}
                          disabled={loading}
                          onEnroll={(id) => void handleEnroll(id, course.title)}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
