import { Link } from 'react-router-dom';
import { useLearner } from '../context/LearnerContext';
import { SkillTag } from '../components/SkillTag';
import { ProgressBar } from '../components/ProgressBar';

export function GapAnalysisPage() {
  const { learner, targetRole, gaps, loading, error, clearError } = useLearner();

  const requiredSkills = targetRole?.required_skills ?? [];
  const metCount = Math.max(0, requiredSkills.length - gaps.length);
  const readinessPercent =
    requiredSkills.length > 0
      ? Math.round((metCount / requiredSkills.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Skill Gap Analysis
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {learner && targetRole
              ? `Comparing ${learner.name}'s current skills against ${targetRole.role_name} requirements.`
              : 'Select a learner profile to analyze role skill gaps.'}
          </p>
        </div>
        {learner && (
          <Link
            to="/recommendations"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            <span>View Recommendations</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        )}
      </div>

      {loading && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          role="status"
        >
          Computing skill gaps...
        </div>
      )}

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            className="text-xs font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

      {!learner || !targetRole ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No active learner found.
          </p>
          <Link
            to="/"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
          >
            Go to Profile &rarr;
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Required Skills</p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {requiredSkills.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Skills Met</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                {metCount}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">Open Gaps</p>
              <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums">
                {gaps.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <ProgressBar percent={readinessPercent} label="Role Readiness" />
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Identified Gaps ({gaps.length})
            </h2>
            {gaps.length === 0 ? (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800">
                All required skills for{' '}
                <span className="font-semibold">{targetRole.role_name}</span> are met. You are role ready!
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {gaps.map((gap) => (
                  <div
                    key={gap.skill_id}
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/60 p-4"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {gap.skill_name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Current:{' '}
                        <span className="font-medium">
                          {gap.current_proficiency ?? 'None'}
                        </span>
                        {' · '}Required:{' '}
                        <span className="font-semibold text-rose-800">
                          {gap.required_proficiency}
                        </span>
                      </p>
                    </div>
                    <SkillTag
                      name={gap.current_proficiency ? 'Below Target' : 'Missing'}
                      variant={gap.current_proficiency ? 'warning' : 'gap'}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Role Requirement Matrix — {targetRole.role_name}
              </h2>
              {targetRole.is_custom ? (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Custom
                </span>
              ) : (
                targetRole.category && (
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {targetRole.category}
                  </span>
                )
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Skill</th>
                    <th className="px-6 py-3 font-semibold">Current Proficiency</th>
                    <th className="px-6 py-3 font-semibold">Required Proficiency</th>
                    <th className="px-6 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requiredSkills.map((req) => {
                    const current = learner.current_skills.find(
                      (s) => s.skill_id === req.skill_id
                    );
                    const gap = gaps.find((g) => g.skill_id === req.skill_id);
                    return (
                      <tr key={req.skill_id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-3.5 font-medium text-slate-900">
                          {req.skill_name}
                        </td>
                        <td className="px-6 py-3.5 text-slate-700">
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
                        <td className="px-6 py-3.5 font-medium text-slate-800">
                          {req.required_proficiency}
                        </td>
                        <td className="px-6 py-3.5">
                          {!gap ? (
                            <SkillTag
                              name={current?.verified ? 'Verified & Met' : 'Met'}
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
