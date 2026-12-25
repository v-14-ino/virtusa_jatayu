import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiErrorMessage, getRoadmapApi } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useLearner } from '../context/LearnerContext';
import { SkillTag } from '../components/SkillTag';
import type { EnrollmentStatus, RoadmapResponse } from '../types';

const STATUS_BADGE_STYLES: Record<EnrollmentStatus, string> = {
  'Not Started': 'border-slate-200 bg-slate-100 text-slate-700',
  'In Progress': 'border-amber-200 bg-amber-50 text-amber-800',
  Completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

const STEP_CIRCLE_STYLES: Record<EnrollmentStatus, string> = {
  'Not Started': 'border-slate-300 bg-white text-slate-700',
  'In Progress': 'border-amber-400 bg-amber-50 text-amber-800',
  Completed: 'border-emerald-500 bg-emerald-500 text-white',
};

export function RoadmapPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { learner, learnerId, targetRole, enrollments, enrollCourse } =
    useLearner();

  const [roadmap, setRoadmap] = useState<RoadmapResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [enrollingId, setEnrollingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isReadOnlyViewer = user !== null && user.role !== 'learner';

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
    if (isReadOnlyViewer || learnerId === null) return;
    setNotice(null);
    setError(null);
    setEnrollingId(courseId);
    try {
      await enrollCourse(courseId);
      await loadRoadmap(learnerId);
      setNotice(`Enrolled in "${title}".`);
    } catch (err) {
      setError(extractApiErrorMessage(err));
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
            Step-by-step ordered learning path tailored to your target role.
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-800">
            Select a target role on Profile
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Once a target role is selected, your prerequisite-ordered roadmap will appear here.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to Profile &rarr;
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Learning Roadmap — {roadmap?.target_role ?? targetRole.role_name}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Prerequisite-ordered course plan estimating weekly study commitment (5 hrs/week).
          </p>
        </div>
        <Link
          to="/report"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Open Report
        </Link>
      </div>

      {isReadOnlyViewer && (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="status"
        >
          Viewing as <span className="font-semibold uppercase">{user.role}</span>{' '}
          (read-only mode). Enrollment actions are disabled.
        </div>
      )}

      {loading && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          role="status"
        >
          Building personalized roadmap...
        </div>
      )}

      {error && (
        <div
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          {error}
        </div>
      )}

      {notice && (
        <div
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </div>
      )}

      {roadmap && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Total Hours
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {roadmap.total_hours} hrs
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Estimated Weeks
              </p>
              <p className="mt-1 text-2xl font-bold text-indigo-700 tabular-nums">
                {roadmap.estimated_weeks}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Steps
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {roadmap.steps.length}
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Recommended Sequence
            </h2>

            {roadmap.steps.length === 0 ? (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-800">
                All required skills for{' '}
                <span className="font-semibold">{roadmap.target_role}</span> are already met! No roadmap steps remaining.
              </div>
            ) : (
              <ol className="mt-5 space-y-4">
                {roadmap.steps.map((step, index) => {
                  const isEnrolled = enrollments.some(
                    (e) => e.course_id === step.course_id
                  );
                  const isLast = index === roadmap.steps.length - 1;

                  return (
                    <li key={step.course_id} className="relative flex gap-4">
                      {!isLast && (
                        <span
                          className="absolute left-5 top-10 h-[calc(100%-0.5rem)] w-px bg-slate-200"
                          aria-hidden="true"
                        />
                      )}
                      <div
                        className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold tabular-nums ${STEP_CIRCLE_STYLES[step.status]}`}
                      >
                        {step.step}
                      </div>

                      <div className="flex-1 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                                {step.skill_name}
                              </span>
                              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 border border-slate-200">
                                {step.level}
                              </span>
                              <span className="text-xs text-slate-500 tabular-nums">
                                {step.duration_hours} hrs
                              </span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {step.title}
                            </h3>
                            <p className="text-xs text-slate-600">{step.reason}</p>
                            {step.prerequisite_for.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[11px] font-medium text-slate-500">
                                  Unlocks:
                                </span>
                                {step.prerequisite_for.map((dep) => (
                                  <span
                                    key={dep}
                                    className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700"
                                  >
                                    {dep}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-col items-end gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE_STYLES[step.status]}`}
                            >
                              {step.status}
                            </span>

                            {isEnrolled ? (
                              <button
                                type="button"
                                onClick={() => navigate('/report')}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                              >
                                Open Report
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={
                                  isReadOnlyViewer || enrollingId === step.course_id
                                }
                                onClick={() =>
                                  void handleEnroll(step.course_id, step.title)
                                }
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                {enrollingId === step.course_id
                                  ? 'Enrolling...'
                                  : 'Enroll'}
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

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Completed skills ({roadmap.skipped_completed_skills.length})
            </h2>
            {roadmap.skipped_completed_skills.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">
                No role-required skills met yet.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {roadmap.skipped_completed_skills.map((skillName) => (
                  <SkillTag key={skillName} name={skillName} verified />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
