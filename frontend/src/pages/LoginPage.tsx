import { useEffect, useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  Plus,
  Route,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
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

const FEATURES = [
  {
    icon: Target,
    title: 'Skill Gap Analysis',
    desc: 'Benchmark current proficiency against 60+ roles or resolve custom targets.',
  },
  {
    icon: Route,
    title: 'Personalized Roadmap',
    desc: 'Prerequisite-ordered learning paths with weekly estimates and PDF reports.',
  },
  {
    icon: ShieldCheck,
    title: 'Enterprise Governance',
    desc: 'Trainer qualification review, course approvals, visibility controls, and audit logs.',
  },
];

export function LoginPage() {
  const { user, authError, clearAuthError, login, register } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [registerRole, setRegisterRole] = useState<RegisterRole>('learner');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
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
                  years_experience: Math.max(
                    0,
                    Math.min(50, Number(experienceYears) || 0)
                  ),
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
    <div className="grid min-h-screen bg-slate-50 lg:grid-cols-12">
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-slate-950 via-indigo-950 to-indigo-900 px-12 py-14 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.35) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-indigo-500/30 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20 backdrop-blur">
            <GraduationCap className="h-5 w-5 text-white" aria-hidden="true" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight">Smart LMS</p>
            <p className="text-xs text-indigo-200">
              Enterprise Skill Recommendation Platform
            </p>
          </div>
        </div>

        <div className="relative z-10 space-y-8">
          <div className="space-y-3">
            <h1 className="text-3xl font-bold leading-tight tracking-tight xl:text-4xl">
              Turn skill gaps into a governed learning roadmap.
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-indigo-100/85">
              One unified workspace for learners, qualified trainers, and platform administrators to align skills with real role expectations.
            </p>
          </div>

          <ul className="space-y-4">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <li key={feat.title} className="flex items-start gap-3.5">
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                    <Icon className="h-4 w-4 text-indigo-200" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{feat.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-indigo-200/80">
                      {feat.desc}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-indigo-300/80">
          Smart Learning Management &amp; Skill Recommendation Platform &middot; v2
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-10">
        <div
          className={`w-full space-y-6 ${isTrainerRegister ? 'max-w-xl' : 'max-w-md'}`}
        >
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-soft">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900">
              Smart LMS
            </h1>
            <p className="text-xs text-slate-500">
              Skill Recommendation Platform
            </p>
          </div>

          <div className="hidden lg:block">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              {tab === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {tab === 'login'
                ? 'Sign in to access your role-based workspace.'
                : registerRole === 'trainer'
                  ? 'Apply as a trainer with your specialization and skills.'
                  : 'Start mapping your skills to your target role.'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card">
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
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
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  tab === 'register'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>

            {tab === 'register' && (
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterRole('learner');
                    setLocalError(null);
                    clearAuthError();
                  }}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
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
                  className={`rounded-lg py-1.5 text-xs font-semibold transition-all ${
                    registerRole === 'trainer'
                      ? 'bg-emerald-600 text-white shadow-sm'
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
                  <label htmlFor="auth-full-name" className="lms-label">
                    Full Name
                  </label>
                  <input
                    id="auth-full-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Lee"
                    className="lms-input mt-1"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="lms-label">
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
                  className="lms-input mt-1"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="lms-label">
                  Password{isTrainerRegister ? ' (min 8 characters)' : ''}
                </label>
                <div className="relative mt-1">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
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
                    className="lms-input pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isTrainerRegister && (
                <div className="space-y-4 rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4">
                  <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                    <div>
                      <label htmlFor="trainer-specialization" className="lms-label">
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
                        className="lms-input mt-1"
                      />
                    </div>
                    <div>
                      <label htmlFor="trainer-experience" className="lms-label">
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
                        className="lms-input mt-1 tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                        Requested Qualifications ({requestedQuals.length}/10)
                      </p>
                      <button
                        type="button"
                        disabled={skillsLoading || requestedQuals.length >= 10}
                        onClick={handleAddSkillRow}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Add Skill</span>
                      </button>
                    </div>

                    {skillsLoading ? (
                      <p className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        <span>Loading skills...</span>
                      </p>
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
                              className="lms-input py-1.5 text-xs"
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
                              className="lms-input py-1.5 text-xs"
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
                              className="lms-input py-1.5 text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              aria-label="Remove qualification row"
                              onClick={() =>
                                setRequestedQuals((prev) =>
                                  prev.filter((_, i) => i !== idx)
                                )
                              }
                              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                disabled={
                  submitting || (isTrainerRegister && requestedQuals.length === 0)
                }
                className="lms-btn-primary w-full py-2.5"
              >
                {submitting && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {submitting
                    ? tab === 'login'
                      ? 'Signing in...'
                      : 'Creating account...'
                    : tab === 'login'
                      ? 'Sign In'
                      : registerRole === 'trainer'
                        ? 'Create Trainer Account'
                        : 'Create Learner Account'}
                </span>
              </button>
            </form>

            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setShowDemo((prev) => !prev)}
                aria-expanded={showDemo}
                className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100/70"
              >
                <span>Demo accounts &mdash; local development only</span>
                {showDemo ? (
                  <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                )}
              </button>
              {showDemo && (
                <div className="border-t border-slate-200/70 px-3.5 py-2.5 text-xs text-slate-600">
                  <ul className="space-y-1">
                    <li>
                      <span className="font-semibold text-violet-700">Admin:</span>{' '}
                      <code className="text-slate-800">admin@smartlms.local</code> /{' '}
                      <code className="text-slate-800">Admin@123</code>
                    </li>
                    <li>
                      <span className="font-semibold text-emerald-700">Trainer:</span>{' '}
                      <code className="text-slate-800">trainer@smartlms.local</code> /{' '}
                      <code className="text-slate-800">Trainer@123</code>
                    </li>
                    <li>
                      <span className="font-semibold text-indigo-700">Learner:</span>{' '}
                      <code className="text-slate-800">alex@example.com</code> /{' '}
                      <code className="text-slate-800">Learner@123</code>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
