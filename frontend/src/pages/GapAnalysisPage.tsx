import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Layers,
  RefreshCw,
  Target,
} from 'lucide-react';
import { useLearner } from '../context/LearnerContext';
import { SkillTag } from '../components/SkillTag';
import { ProgressBar } from '../components/ProgressBar';
import { Skeleton, SkeletonCard, SkeletonTable } from '../components/Skeleton';

function ReadinessRing({ percent }: { percent: number }) {
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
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
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-slate-900">
        {clamped}%
      </span>
    </div>
  );
}

export function GapAnalysisPage() {
  const { learner, targetRole, gaps, loading, error, clearError, refreshReport } =
    useLearner();

  const requiredSkills = targetRole?.required_skills ?? [];
  const metCount = Math.max(0, requiredSkills.length - gaps.length);
  const readinessPercent =
    requiredSkills.length > 0
      ? Math.round((metCount / requiredSkills.length) * 100)
      : 0;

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
        <SkeletonTable rows={4} columns={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Skill Gap Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {learner && targetRole
              ? `Benchmarking ${learner.name}'s current skills against ${targetRole.role_name} requirements.`
              : 'Select a target role on Profile to analyze skill gaps.'}
          </p>
        </div>
        {learner && targetRole && (
          <Link to="/recommendations" className="lms-btn-primary">
            <span>View Recommendations</span>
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

      {!learner || !targetRole ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">
            Select a target role on Profile first
          </p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            Once you confirm a target role, your required skills and open gaps will be computed here.
          </p>
          <Link to="/" className="lms-btn-primary mt-5">
            <span>Go to Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : requiredSkills.length === 0 ? (
        <div className="lms-card p-8 text-center">
          <p className="text-base font-semibold text-slate-900">
            No required skills configured for {targetRole.role_name}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Choose another target role or update custom role skills on Profile.
          </p>
          <Link to="/" className="lms-btn-secondary mt-4">
            Back to Profile
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Required Skills
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {requiredSkills.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Layers className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Skills Met
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                  {metCount}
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
                  {gaps.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Target className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-center gap-3.5">
              <ReadinessRing percent={readinessPercent} />
              <div className="min-w-0 flex-1">
                <ProgressBar percent={readinessPercent} label="Role Readiness" />
              </div>
            </div>
          </div>

          <section className="lms-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Identified Gaps ({gaps.length})
              </h2>
              {gaps.length > 0 && (
                <Link
                  to="/recommendations"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <span>Browse all courses</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            {gaps.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-base font-semibold text-emerald-950">
                      All required skills satisfied
                    </p>
                    <p className="mt-0.5 text-sm text-emerald-800">
                      You meet every requirement for{' '}
                      <span className="font-semibold">{targetRole.role_name}</span>.
                    </p>
                  </div>
                </div>
                <Link to="/roadmap" className="lms-btn bg-emerald-600 text-white hover:bg-emerald-700">
                  <span>View Roadmap</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {gaps.map((gap) => {
                  const isMissing = !gap.current_proficiency;
                  return (
                    <div
                      key={gap.skill_id}
                      className={`flex flex-col justify-between gap-4 rounded-xl border p-4 transition-shadow hover:shadow-card-hover ${
                        isMissing
                          ? 'border-rose-200 bg-rose-50/40'
                          : 'border-amber-200 bg-amber-50/40'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isMissing
                                ? 'bg-rose-100 text-rose-600'
                                : 'bg-amber-100 text-amber-700'
                            }`}
                          >
                            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {gap.skill_name}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              <span className="lms-badge border-slate-200 bg-white text-slate-700">
                                Current: {gap.current_proficiency ?? 'None'}
                              </span>
                              <span
                                className={`lms-badge ${
                                  isMissing
                                    ? 'border-rose-200 bg-white text-rose-700'
                                    : 'border-amber-200 bg-white text-amber-800'
                                }`}
                              >
                                Required: {gap.required_proficiency}
                              </span>
                            </div>
                          </div>
                        </div>

                        <SkillTag
                          name={isMissing ? 'Missing' : 'Below Target'}
                          variant={isMissing ? 'gap' : 'warning'}
                        />
                      </div>

                      <div className="flex justify-end border-t border-slate-200/60 pt-3">
                        <Link
                          to="/recommendations"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
                        >
                          <span>View Courses</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-slate-900">
                Role Requirement Matrix — {targetRole.role_name}
              </h2>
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
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold sm:px-6">Skill</th>
                    <th className="px-5 py-3 font-semibold sm:px-6">
                      Current Proficiency
                    </th>
                    <th className="px-5 py-3 font-semibold sm:px-6">
                      Required Proficiency
                    </th>
                    <th className="px-5 py-3 font-semibold sm:px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requiredSkills.map((req) => {
                    const current = learner.current_skills.find(
                      (s) => s.skill_id === req.skill_id
                    );
                    const gap = gaps.find((g) => g.skill_id === req.skill_id);
                    return (
                      <tr key={req.skill_id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-900 sm:px-6">
                          {req.skill_name}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700 sm:px-6">
                          {current ? (
                            <SkillTag
                              name={current.proficiency}
                              verified={current.verified}
                              variant="current"
                            />
                          ) : (
                            <span className="text-xs italic text-slate-400">
                              None
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-800 sm:px-6">
                          {req.required_proficiency}
                        </td>
                        <td className="px-5 py-3.5 sm:px-6">
                          {!gap ? (
                            <SkillTag
                              name={current?.verified ? 'Verified & Met' : 'Met'}
                              verified={current?.verified}
                              variant="verified"
                            />
                          ) : gap.current_proficiency ? (
                            <SkillTag name="Upgrade Needed" variant="warning" />
                          ) : (
                            <SkillTag name="Missing" variant="gap" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
