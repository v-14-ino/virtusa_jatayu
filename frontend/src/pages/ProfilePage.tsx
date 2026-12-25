import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useLearner } from '../context/LearnerContext';
import { RoleSelector } from '../components/RoleSelector';
import { CourseCard } from '../components/CourseCard';
import { SkillTag } from '../components/SkillTag';
import type { ProficiencyInput, RoleResolveResult } from '../types';

const PROFICIENCY_OPTIONS: ProficiencyInput[] = [
  'None',
  'Beginner',
  'Intermediate',
  'Advanced',
];

export function ProfilePage() {
  const {
    roles,
    skills,
    learner,
    targetRole,
    recommendations,
    enrollments,
    loading,
    error,
    clearError,
    searchRoles,
    loadLearner,
    createLearner,
    resolveRole,
    confirmRole,
    updateSkillProficiency,
    enrollCourse,
  } = useLearner();

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRoleId, setNewRoleId] = useState<number>(1);
  const [loadIdInput, setLoadIdInput] = useState('1');
  const [notice, setNotice] = useState<string | null>(null);

  const handleCreateLearner = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    clearError();
    try {
      const created = await createLearner({
        name: newName,
        email: newEmail,
        target_role_id: newRoleId,
      });
      setNewName('');
      setNewEmail('');
      setLoadIdInput(String(created.learner_id));
      setNotice(`Created profile for ${created.name} (ID #${created.learner_id}).`);
    } catch {
      return;
    }
  };

  const handleLoadLearner = async (e: FormEvent) => {
    e.preventDefault();
    const numericId = Number(loadIdInput);
    if (Number.isNaN(numericId) || numericId <= 0) return;
    setNotice(null);
    clearError();
    await loadLearner(numericId);
  };

  const handleConfirmRole = async (
    resolved: RoleResolveResult,
    manualSkillIds?: number[]
  ) => {
    setNotice(null);
    clearError();
    try {
      const confirmed = await confirmRole(resolved, manualSkillIds);
      setNotice(
        `Target role set to "${confirmed.role_name}" (${confirmed.required_skills.length} required skills).`
      );
    } catch {
      return;
    }
  };

  const handleSkillChange = async (
    skillId: number,
    proficiency: ProficiencyInput
  ) => {
    setNotice(null);
    clearError();
    await updateSkillProficiency(skillId, proficiency);
  };

  const handleEnroll = async (courseId: number, title: string) => {
    setNotice(null);
    clearError();
    try {
      await enrollCourse(courseId);
      setNotice(`Enrolled in "${title}". Track progress on the Report page.`);
    } catch {
      return;
    }
  };

  const relatedCourses = recommendations.additional_courses.filter(
    (c) => c.relation === 'role_related'
  );
  const otherCourses = recommendations.additional_courses.filter(
    (c) => c.relation === 'other'
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Learner Profile
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure learner profile, resolve any seeded or custom target role, and assess role-required skills.
          </p>
        </div>
        {learner && (
          <Link
            to="/gaps"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            <span>Analyze Skill Gaps</span>
            <span aria-hidden="true">&rarr;</span>
          </Link>
        )}
      </div>

      {loading && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          role="status"
        >
          Syncing with Smart LMS API...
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

      {notice && (
        <div
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-6 lg:col-span-1">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Load Learner by ID
            </h2>
            <form onSubmit={handleLoadLearner} className="mt-3 flex gap-2">
              <input
                type="number"
                min={1}
                value={loadIdInput}
                onChange={(e) => setLoadIdInput(e.target.value)}
                aria-label="Learner ID"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                Load
              </button>
            </form>
            {learner && (
              <p className="mt-2 text-xs text-slate-500">
                Active: <span className="font-semibold text-slate-800">{learner.name}</span> (#{learner.learner_id})
              </p>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Create New Learner
            </h2>
            <form onSubmit={handleCreateLearner} className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="learner-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="learner-name"
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="learner-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email
                </label>
                <input
                  id="learner-email"
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jordan@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label
                  htmlFor="learner-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  Starting Role
                </label>
                <select
                  id="learner-role"
                  value={newRoleId}
                  onChange={(e) => setNewRoleId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {roles.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {r.role_name}
                      {r.category ? ` (${r.category})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                Create Learner
              </button>
            </form>
          </div>
        </section>

        <section className="space-y-6 lg:col-span-2">
          {!learner || !targetRole ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-700">
                No active learner selected.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Load an existing learner ID or create a new profile to continue.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      {learner.name}
                    </h2>
                    {learner.email && (
                      <p className="text-sm text-slate-500">{learner.email}</p>
                    )}
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 tabular-nums">
                    Learner #{learner.learner_id}
                  </span>
                </div>

                <div className="border-t border-slate-100 pt-4">
                  <RoleSelector
                    key={targetRole.role_id}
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
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-semibold text-indigo-800">
                      {targetRole.role_name}
                    </span>
                    {targetRole.is_custom ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-semibold text-amber-800">
                        Custom
                      </span>
                    ) : (
                      targetRole.category && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                          {targetRole.category}
                        </span>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Skills required for {targetRole.role_name}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Showing only the {targetRole.required_skills.length} required skills for this target role.
                    </p>
                  </div>
                  <Link
                    to="/gaps"
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View Gap Analysis &rarr;
                  </Link>
                </div>

                <div className="mt-4 divide-y divide-slate-100">
                  {targetRole.required_skills.map((req) => {
                    const existing = learner.current_skills.find(
                      (s) => s.skill_id === req.skill_id
                    );
                    const value: ProficiencyInput = existing
                      ? existing.proficiency
                      : 'None';

                    return (
                      <div
                        key={req.skill_id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {req.skill_name}
                          </span>
                          <SkillTag
                            name={`Required: ${req.required_proficiency}`}
                            variant="neutral"
                          />
                          {existing?.verified && (
                            <SkillTag
                              name="Verified"
                              verified
                              variant="verified"
                            />
                          )}
                        </div>

                        <select
                          aria-label={`Your proficiency for ${req.skill_name}`}
                          value={value}
                          disabled={loading}
                          onChange={(e) =>
                            void handleSkillChange(
                              req.skill_id,
                              e.target.value as ProficiencyInput
                            )
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
              </div>
            </>
          )}
        </section>
      </div>

      {learner && targetRole && (
        <section className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Additional courses
            </h2>
            <p className="text-xs text-slate-500">
              Deepen strengths related to {targetRole.role_name} or explore cross-functional electives.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Related to {targetRole.role_name}
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {relatedCourses.length} course
                {relatedCourses.length === 1 ? '' : 's'}
              </span>
            </div>
            {relatedCourses.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-xs text-slate-500">
                Meet a required skill above to unlock advanced/related courses for {targetRole.role_name}.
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
                      disabled={loading}
                      onEnroll={(id) => void handleEnroll(id, course.title)}
                    />
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-800">
                Other / Elective courses
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {otherCourses.length} shown
              </span>
            </div>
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
                    disabled={loading}
                    onEnroll={(id) => void handleEnroll(id, course.title)}
                  />
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
