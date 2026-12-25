import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  FileText,
  Layers,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { extractApiErrorMessage, getRoadmapApi } from '../api/client';
import { useLearner } from '../context/LearnerContext';
import { useToast } from '../components/Toast';
import { SkillTag } from '../components/SkillTag';
import { Skeleton, SkeletonCard } from '../components/Skeleton';
import type { EnrollmentStatus, RoadmapResponse } from '../types';

const STATUS_BADGE_STYLES: Record<EnrollmentStatus, string> = {
  'Not Started': 'border-slate-200 bg-slate-100 text-slate-700',
  'In Progress': 'border-amber-200 bg-amber-50 text-amber-800',
  Completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

const STEP_CIRCLE_STYLES: Record<EnrollmentStatus, string> = {
  'Not Started': 'border-slate-300 bg-white text-slate-700 shadow-sm',
  'In Progress': 'border-amber-400 bg-amber-50 text-amber-800 shadow-sm',
  Completed: 'border-emerald-500 bg-emerald-500 text-white shadow-sm',
};

export function RoadmapPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { learner, learnerId, targetRole, enrollments, enrollCourse } =
    useLearner();

  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [enrollingId, setEnrollingId] = useState<number | null>(null);

  const loadRoadmap = useCallback(async (id: number) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getRoadmapApi(id);
      setRoadmap(data);
    } catch (err) {
      setRoadmap(null);
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (learnerId === null || !targetRole) {
      setRoadmap(null);
      setError(null);
      return;
    }
    void loadRoadmap(learnerId);
  }, [learnerId, targetRole, loadRoadmap]);

  const handleEnroll = async (courseId: number, title: string) => {
    if (learnerId === null) return;
    setError(null);
    setEnrollingId(courseId);
    try {
      await enrollCourse(courseId);
      await loadRoadmap(learnerId);
      toast.success(`Enrolled in "${title}".`);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setEnrollingId(null);
    }
  };

  if (!learner || !targetRole) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Learning Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prerequisite-ordered learning path tailored to your target role.
          </p>
        </div>
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">
            Select a target role on Profile
          </p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Once a target role is selected, your prerequisite-ordered roadmap will appear here.
          </p>
          <Link to="/" className="lms-btn-primary mt-5">
            <span>Go to Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  const completedStepsCount = roadmap
    ? roadmap.steps.filter((s) => s.status === 'Completed').length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Learning Roadmap &mdash; {roadmap?.target_role ?? targetRole.role_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prerequisite-ordered steps (estimated at 5 hrs/week).
          </p>
        </div>
        <Link to="/report" className="lms-btn-secondary">
          <FileText className="h-4 w-4" aria-hidden="true" />
          <span>Open Report</span>
        </Link>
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
          {learnerId !== null && (
            <button
              type="button"
              onClick={() => void loadRoadmap(learnerId)}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}

      {loading && !roadmap ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
          </div>
          <div className="lms-card space-y-4">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      ) : (
        roadmap && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="lms-card flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Total Hours
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                    {roadmap.total_hours} hrs
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="lms-card flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Estimated Weeks
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                    {roadmap.estimated_weeks}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="lms-card flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Total Steps
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                    {roadmap.steps.length}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>

              <div className="lms-card flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Completed Steps
                  </p>
                  <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                    {completedStepsCount}
                  </p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </div>

            <section className="lms-card">
              <h2 className="text-base font-semibold text-slate-900">
                Recommended Sequence
              </h2>

              {roadmap.steps.length === 0 ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-6">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-base font-semibold text-emerald-950">
                        No remaining steps &mdash; all required skills are met
                      </p>
                      <p className="mt-0.5 text-sm text-emerald-800">
                        You have satisfied every required skill for{' '}
                        <span className="font-semibold">{roadmap.target_role}</span>.
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/report"
                    className="lms-btn bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <span>Open Report</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>
              ) : (
                <ol className="mt-5 space-y-4">
                  {roadmap.steps.map((step, index) => {
                    const isEnrolled = enrollments.some(
                      (e) => e.course_id === step.course_id
                    );
                    const isCompleted = step.status === 'Completed';
                    const isLast = index === roadmap.steps.length - 1;

                    return (
                      <li key={step.course_id} className="relative flex gap-3.5 sm:gap-4">
                        {!isLast && (
                          <span
                            className="absolute left-5 top-10 h-[calc(100%-0.25rem)] w-0.5 bg-slate-200"
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums ${STEP_CIRCLE_STYLES[step.status]}`}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            step.step
                          )}
                        </div>

                        <div className="min-w-0 flex-1 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-colors hover:border-slate-300 hover:bg-white">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                                  {step.skill_name}
                                </span>
                                <span className="lms-badge border-slate-200 bg-white text-slate-600">
                                  {step.level}
                                </span>
                                <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-slate-500">
                                  <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                  {step.duration_hours} hrs
                                </span>
                              </div>
                              <h3 className="text-base font-semibold text-slate-900">
                                {step.title}
                              </h3>
                              <p className="text-xs text-slate-600">{step.reason}</p>
                              {step.prerequisite_for.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  {step.prerequisite_for.map((dep) => (
                                    <span
                                      key={dep}
                                      className="lms-badge border-indigo-200 bg-indigo-50 text-indigo-700"
                                    >
                                      Prerequisite for: {dep}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex flex-row items-center gap-2 sm:flex-col sm:items-end">
                              <span
                                className={`lms-badge ${STATUS_BADGE_STYLES[step.status]}`}
                              >
                                {step.status}
                              </span>

                              {isCompleted ? (
                                <button
                                  type="button"
                                  disabled
                                  className="lms-btn border border-emerald-200 bg-emerald-50 py-1.5 text-xs text-emerald-700"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Completed</span>
                                </button>
                              ) : isEnrolled ? (
                                <button
                                  type="button"
                                  onClick={() => navigate('/report')}
                                  className="lms-btn-secondary py-1.5 text-xs"
                                >
                                  <span>Open Report</span>
                                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={enrollingId === step.course_id}
                                  onClick={() =>
                                    void handleEnroll(step.course_id, step.title)
                                  }
                                  className="lms-btn-primary py-1.5 text-xs"
                                >
                                  {enrollingId === step.course_id && (
                                    <Loader2
                                      className="h-3.5 w-3.5 animate-spin"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {enrollingId === step.course_id
                                      ? 'Enrolling...'
                                      : 'Enroll'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {roadmap.skipped_completed_skills.length > 0 && (
              <section className="lms-card">
                <h2 className="text-sm font-semibold text-slate-900">
                  Completed skills ({roadmap.skipped_completed_skills.length})
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {roadmap.skipped_completed_skills.map((skillName) => (
                    <SkillTag key={skillName} name={skillName} verified />
                  ))}
                </div>
              </section>
            )}
          </>
        )
      )}
    </div>
  );
}
