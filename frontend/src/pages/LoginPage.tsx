import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { extractApiErrorMessage, fetchSkills } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Proficiency, Skill } from '../types';

type AuthTab = 'login' | 'register';
type RegisterRole = 'learner' | 'trainer';

interface RequestedSkillRow {
  skill_id: number;
  proficiency: Proficiency;
  years_experience: number;
}

const PROFICIENCIES: Proficiency[] = ['Beginner', 'Intermediate', 'Advanced'];

export function LoginPage() {
  const { user, authError, clearAuthError, login, register } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [registerRole, setRegisterRole] = useState<RegisterRole>('learner');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [skills, setSkills] = useState<Skill[]>([]);
  const [skillsLoading, setSkillsLoading] = useState(false);
  const [requestedQuals, setRequestedQuals] = useState<RequestedSkillRow[]>([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (tab !== 'register' || registerRole !== 'trainer' || skills.length > 0) {
      return;
    }
    let active = true;
    setSkillsLoading(true);
    fetchSkills()
      .then((data) => {
        if (!active) return;
        setSkills(data);
        setRequestedQuals((prev) =>
          prev.length === 0 && data.length > 0
            ? [
                {
                  skill_id: data[0].skill_id,
                  proficiency: 'Intermediate',
                  years_experience: Math.max(0, Math.min(50, Number(experienceYears) || 0)),
                },
              ]
            : prev
        );
      })
      .catch((err) => {
        if (!active) return;
        setLocalError(extractApiErrorMessage(err));
      })
      .finally(() => {
        if (active) setSkillsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [tab, registerRole, skills.length, experienceYears]);

  if (user) {
    const dest =
      user.role === 'admin'
        ? '/admin'
        : user.role === 'trainer'
          ? '/trainer'
          : '/';
    return <Navigate to={dest} replace />;
  }

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setLocalError(null);
    clearAuthError();
  };

  const handleAddSkillRow = () => {
    if (skills.length === 0 || requestedQuals.length >= 10) return;
    const nextSkill =
      skills.find((s) => !requestedQuals.some((q) => q.skill_id === s.skill_id)) ??
      skills[0];
    setRequestedQuals((prev) => [
      ...prev,
      {
        skill_id: nextSkill.skill_id,
        proficiency: 'Intermediate',
        years_experience: Math.max(0, Math.min(50, Number(experienceYears) || 0)),
      },
    ]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthError();

    if (tab === 'register' && registerRole === 'trainer') {
      const exp = Number(experienceYears);
      if (specialization.trim().length < 2) {
        setLocalError('Specialization must be at least 2 characters.');
        return;
      }
      if (!Number.isInteger(exp) || exp < 0 || exp > 50) {
        setLocalError('Total experience years must be an integer between 0 and 50.');
        return;
      }
      if (requestedQuals.length === 0) {
        setLocalError('Add at least 1 requested skill qualification.');
        return;
      }
      const uniqueIds = new Set(requestedQuals.map((q) => q.skill_id));
      if (uniqueIds.size !== requestedQuals.length) {
        setLocalError('Each requested skill must be unique.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (tab === 'login') {
        await login({ email, password });
      } else if (registerRole === 'learner') {
        await register({ full_name: fullName, email, password, role: 'learner' });
      } else {
        const exp = Number(experienceYears);
        await register({
          full_name: fullName,
          email,
          password,
          role: 'trainer',
          trainer_profile: {
            specialization: specialization.trim(),
            experience_years: exp,
          },
          requested_qualifications: requestedQuals.map((q) => ({
            skill_id: q.skill_id,
            proficiency: q.proficiency,
            years_experience: q.years_experience,
          })),
        });
      }
    } catch {
      return;
    } finally {
      setSubmitting(false);
    }
  };

  const displayError = localError ?? authError;
  const isTrainerRegister = tab === 'register' && registerRole === 'trainer';

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div
        className={`w-full space-y-6 ${isTrainerRegister ? 'max-w-xl' : 'max-w-md'}`}
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <svg
              className="h-6 w-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M22 10 12 5 2 10l10 5 10-5Z" />
              <path d="M6 12v5c3 3 9 3 12 0v-5" />
            </svg>
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Smart LMS
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Skill Recommendation Platform
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchTab('login')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Register
            </button>
          </div>

          {tab === 'register' && (
            <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => {
                  setRegisterRole('learner');
                  setLocalError(null);
                  clearAuthError();
                }}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  registerRole === 'learner'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Learner
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegisterRole('trainer');
                  setLocalError(null);
                  clearAuthError();
                }}
                className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                  registerRole === 'trainer'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Trainer
              </button>
            </div>
          )}

          {displayError && (
            <div
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-800"
              role="alert"
            >
              {displayError}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {tab === 'register' && (
              <div>
                <label
                  htmlFor="auth-full-name"
                  className="block text-xs font-medium text-slate-700"
                >
                  Full Name
                </label>
                <input
                  id="auth-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  isTrainerRegister ? 'jordan@smartlms.local' : 'alex@example.com'
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-slate-700"
              >
                Password{isTrainerRegister ? ' (min 8 characters)' : ''}
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={
                  tab === 'register' ? (registerRole === 'trainer' ? 8 : 6) : 1
                }
                autoComplete={
                  tab === 'login' ? 'current-password' : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {isTrainerRegister && (
              <div className="space-y-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
                <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                  <div>
                    <label
                      htmlFor="trainer-specialization"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Specialization / Specific Role
                    </label>
                    <input
                      id="trainer-specialization"
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      placeholder="e.g., Data Analytics Trainer"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="trainer-experience"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Experience (yrs)
                    </label>
                    <input
                      id="trainer-experience"
                      type="number"
                      required
                      min={0}
                      max={50}
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Requested Qualifications ({requestedQuals.length}/10)
                    </p>
                    <button
                      type="button"
                      disabled={skillsLoading || requestedQuals.length >= 10}
                      onClick={handleAddSkillRow}
                      className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                    >
                      + Add Skill
                    </button>
                  </div>

                  {skillsLoading ? (
                    <p className="text-xs text-slate-500">Loading skills...</p>
                  ) : requestedQuals.length === 0 ? (
                    <p className="text-xs text-rose-700">
                      Add at least 1 skill to submit your trainer application.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {requestedQuals.map((q, idx) => (
                        <div
                          key={idx}
                          className="grid gap-2 sm:grid-cols-[1fr_130px_76px_auto]"
                        >
                          <select
                            aria-label="Requested skill"
                            value={q.skill_id}
                            onChange={(e) =>
                              setRequestedQuals((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? { ...row, skill_id: Number(e.target.value) }
                                    : row
                                )
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                          >
                            {skills.map((s) => (
                              <option key={s.skill_id} value={s.skill_id}>
                                {s.skill_name}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label="Proficiency"
                            value={q.proficiency}
                            onChange={(e) =>
                              setRequestedQuals((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        proficiency: e.target.value as Proficiency,
                                      }
                                    : row
                                )
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                          >
                            {PROFICIENCIES.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            aria-label="Skill experience years"
                            min={0}
                            max={50}
                            value={q.years_experience}
                            onChange={(e) =>
                              setRequestedQuals((prev) =>
                                prev.map((row, i) =>
                                  i === idx
                                    ? {
                                        ...row,
                                        years_experience: Number(e.target.value),
                                      }
                                    : row
                                )
                              )
                            }
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setRequestedQuals((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-slate-600">
                    Your requested qualifications start as <b>pending</b> until approved by Admin.
                  </p>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || (isTrainerRegister && requestedQuals.length === 0)}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? tab === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : tab === 'login'
                  ? 'Sign In'
                  : registerRole === 'trainer'
                    ? 'Create Trainer Account'
                    : 'Create Learner Account'}
            </button>
          </form>

          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-700">Seeded accounts:</p>
            <ul className="mt-1 space-y-0.5">
              <li>
                Learner: <code className="text-slate-800">alex@example.com</code> /{' '}
                <code className="text-slate-800">Learner@123</code>
              </li>
              <li>
                Trainer: <code className="text-slate-800">trainer@smartlms.local</code> /{' '}
                <code className="text-slate-800">Trainer@123</code>
              </li>
              <li>
                Admin: <code className="text-slate-800">admin@smartlms.local</code> /{' '}
                <code className="text-slate-800">Admin@123</code>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
