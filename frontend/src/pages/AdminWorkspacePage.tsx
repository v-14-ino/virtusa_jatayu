import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  createAdminLearnerApi,
  createAdminTrainerApi,
  extractApiErrorMessage,
  fetchRoles,
  fetchSkills,
  getAdminAuditApi,
  getAdminCoursesApi,
  getAdminLearnersApi,
  getAdminOverviewApi,
  getAdminTrainersApi,
  setCourseApprovalApi,
  setCourseVisibilityApi,
  updateAdminLearnerApi,
  updateAdminTrainerApi,
  updateTrainerQualificationApi,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import type {
  AdminAuditLog,
  AdminCourse,
  AdminLearner,
  AdminOverview,
  AdminQualificationInput,
  AdminTrainer,
  ApprovalStatus,
  Proficiency,
  Role,
  Skill,
} from '../types';

type TabKey = 'overview' | 'trainers' | 'learners' | 'courses' | 'audit';

const PROFICIENCIES: Proficiency[] = ['Beginner', 'Intermediate', 'Advanced'];

const APPROVAL_BADGE: Record<ApprovalStatus, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

export function AdminWorkspacePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [trainers, setTrainers] = useState<AdminTrainer[]>([]);
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Course filters + inline reject note
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [visibleFilter, setVisibleFilter] = useState<string>('');
  const [rejectingCourseId, setRejectingCourseId] = useState<number | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // Audit limit
  const [auditLimit, setAuditLimit] = useState<number>(100);

  // Trainer form state
  const [showTrainerForm, setShowTrainerForm] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState<AdminTrainer | null>(null);
  const [trName, setTrName] = useState('');
  const [trEmail, setTrEmail] = useState('');
  const [trPassword, setTrPassword] = useState('');
  const [trSpecialization, setTrSpecialization] = useState('');
  const [trExperienceYears, setTrExperienceYears] = useState('0');
  const [trActive, setTrActive] = useState(true);
  const [trQuals, setTrQuals] = useState<AdminQualificationInput[]>([]);

  // Inline qualification rejection state
  const [rejectingQualKey, setRejectingQualKey] = useState<string | null>(null);
  const [qualRejectNote, setQualRejectNote] = useState('');

  // Learner form state
  const [showLearnerForm, setShowLearnerForm] = useState(false);
  const [editingLearner, setEditingLearner] = useState<AdminLearner | null>(null);
  const [lrName, setLrName] = useState('');
  const [lrEmail, setLrEmail] = useState('');
  const [lrPassword, setLrPassword] = useState('');
  const [lrRoleId, setLrRoleId] = useState<string>('');
  const [lrActive, setLrActive] = useState(true);

  const loadOverview = useCallback(async () => {
    const data = await getAdminOverviewApi();
    setOverview(data);
  }, []);

  const loadTrainers = useCallback(async () => {
    const data = await getAdminTrainersApi();
    setTrainers(data);
  }, []);

  const loadLearners = useCallback(async () => {
    const data = await getAdminLearnersApi();
    setLearners(data);
  }, []);

  const loadCourses = useCallback(async () => {
    const data = await getAdminCoursesApi({
      status: statusFilter || undefined,
      visible: visibleFilter || undefined,
    });
    setCourses(data);
  }, [statusFilter, visibleFilter]);

  const loadAudit = useCallback(async () => {
    const data = await getAdminAuditApi(auditLimit);
    setAuditLogs(data);
  }, [auditLimit]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [skillsData, rolesData] = await Promise.all([
        fetchSkills(),
        fetchRoles(undefined, 200),
      ]);
      setSkills(skillsData);
      setRoles(rolesData);
      await Promise.all([
        loadOverview(),
        loadTrainers(),
        loadLearners(),
        loadCourses(),
        loadAudit(),
      ]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadTrainers, loadLearners, loadCourses, loadAudit]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    void loadCourses().catch((err) => setError(extractApiErrorMessage(err)));
  }, [loadCourses]);

  useEffect(() => {
    void loadAudit().catch((err) => setError(extractApiErrorMessage(err)));
  }, [loadAudit]);

  // --- Trainer Handlers ---
  const openNewTrainer = () => {
    setEditingTrainer(null);
    setTrName('');
    setTrEmail('');
    setTrPassword('');
    setTrSpecialization('');
    setTrExperienceYears('0');
    setTrActive(true);
    setTrQuals(
      skills.length > 0
        ? [{ skill_id: skills[0].skill_id, proficiency: 'Intermediate', years_experience: 2 }]
        : []
    );
    setShowTrainerForm(true);
    setError(null);
    setNotice(null);
  };

  const openEditTrainer = (trainer: AdminTrainer) => {
    setEditingTrainer(trainer);
    setTrName(trainer.full_name);
    setTrEmail(trainer.email);
    setTrPassword('');
    setTrSpecialization(trainer.specialization ?? '');
    setTrExperienceYears(String(trainer.experience_years ?? 0));
    setTrActive(trainer.is_active);
    setTrQuals(
      trainer.qualifications.map((q) => ({
        skill_id: q.skill_id,
        proficiency: q.proficiency,
        years_experience: q.years_experience,
      }))
    );
    setShowTrainerForm(true);
    setError(null);
    setNotice(null);
  };

  const handleAddQualRow = () => {
    if (skills.length === 0) return;
    const nextSkill =
      skills.find((s) => !trQuals.some((q) => q.skill_id === s.skill_id)) ??
      skills[0];
    setTrQuals((prev) => [
      ...prev,
      {
        skill_id: nextSkill.skill_id,
        proficiency: 'Intermediate',
        years_experience: 1,
      },
    ]);
  };

  const handleTrainerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const expYears = Number(trExperienceYears);
    const trimmedSpec = trSpecialization.trim();
    if (!Number.isInteger(expYears) || expYears < 0 || expYears > 50) {
      setError('Experience years must be an integer between 0 and 50.');
      return;
    }
    if (trimmedSpec.length > 0 && trimmedSpec.length < 2) {
      setError('Specialization must be at least 2 characters.');
      return;
    }
    setBusyKey('trainer-form');
    try {
      if (editingTrainer) {
        await updateAdminTrainerApi(editingTrainer.user_id, {
          full_name: trName.trim(),
          email: trEmail.trim().toLowerCase(),
          specialization: trimmedSpec || undefined,
          experience_years: expYears,
          is_active: trActive,
          qualifications: trQuals,
        });
        setNotice(`Updated trainer "${trEmail.trim().toLowerCase()}".`);
      } else {
        await createAdminTrainerApi({
          full_name: trName.trim(),
          email: trEmail.trim().toLowerCase(),
          password: trPassword,
          specialization: trimmedSpec || undefined,
          experience_years: expYears,
          qualifications: trQuals,
        });
        setNotice(`Created trainer "${trEmail.trim().toLowerCase()}".`);
      }
      setShowTrainerForm(false);
      setEditingTrainer(null);
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleTrainerActive = async (trainer: AdminTrainer) => {
    setError(null);
    setNotice(null);
    setBusyKey(`tr-${trainer.user_id}`);
    try {
      const nextActive = !trainer.is_active;
      await updateAdminTrainerApi(trainer.user_id, { is_active: nextActive });
      setNotice(
        `Trainer "${trainer.email}" ${nextActive ? 'activated' : 'deactivated'}.`
      );
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleDecideTrainerQualification = async (
    trainer: AdminTrainer,
    skillId: number,
    skillName: string,
    decision: 'approve' | 'reject',
    note?: string
  ) => {
    const key = `qual-${trainer.user_id}-${skillId}`;
    setError(null);
    setNotice(null);
    setBusyKey(key);
    try {
      await updateTrainerQualificationApi(trainer.user_id, skillId, {
        decision,
        note: note?.trim() || undefined,
      });
      setRejectingQualKey(null);
      setQualRejectNote('');
      setNotice(
        decision === 'approve'
          ? `Approved "${skillName}" for ${trainer.full_name}.`
          : `Rejected "${skillName}" for ${trainer.full_name}.`
      );
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  // --- Learner Handlers ---
  const openNewLearner = () => {
    setEditingLearner(null);
    setLrName('');
    setLrEmail('');
    setLrPassword('');
    setLrRoleId('');
    setLrActive(true);
    setShowLearnerForm(true);
    setError(null);
    setNotice(null);
  };

  const openEditLearner = (learner: AdminLearner) => {
    setEditingLearner(learner);
    setLrName(learner.name);
    setLrEmail(learner.email ?? '');
    setLrPassword('');
    setLrRoleId(
      learner.target_role_id !== null ? String(learner.target_role_id) : ''
    );
    setLrActive(learner.is_active);
    setShowLearnerForm(true);
    setError(null);
    setNotice(null);
  };

  const handleLearnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusyKey('learner-form');
    const parsedRoleId = lrRoleId.trim() ? Number(lrRoleId) : null;
    try {
      if (editingLearner) {
        await updateAdminLearnerApi(editingLearner.learner_id, {
          name: lrName.trim(),
          email: lrEmail.trim().toLowerCase(),
          target_role_id: parsedRoleId,
          is_active: lrActive,
        });
        setNotice(`Updated learner "${lrName.trim()}".`);
      } else {
        await createAdminLearnerApi({
          full_name: lrName.trim(),
          email: lrEmail.trim().toLowerCase(),
          password: lrPassword,
          target_role_id: parsedRoleId,
        });
        setNotice(`Created learner "${lrName.trim()}".`);
      }
      setShowLearnerForm(false);
      setEditingLearner(null);
      await Promise.all([loadLearners(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleLearnerActive = async (learner: AdminLearner) => {
    setError(null);
    setNotice(null);
    setBusyKey(`lr-${learner.learner_id}`);
    try {
      const nextActive = !learner.is_active;
      await updateAdminLearnerApi(learner.learner_id, { is_active: nextActive });
      setNotice(
        `Learner "${learner.name}" ${nextActive ? 'activated' : 'deactivated'}.`
      );
      await Promise.all([loadLearners(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  // --- Course Handlers ---
  const handleApproveCourse = async (course: AdminCourse) => {
    setError(null);
    setNotice(null);
    setBusyKey(`course-${course.course_id}`);
    try {
      await setCourseApprovalApi(course.course_id, { decision: 'approve' });
      setNotice(`Approved "${course.title}" (now visible to learners).`);
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRejectCourse = async (course: AdminCourse) => {
    setError(null);
    setNotice(null);
    setBusyKey(`course-${course.course_id}`);
    try {
      await setCourseApprovalApi(course.course_id, {
        decision: 'reject',
        note: rejectNote.trim() || undefined,
      });
      setRejectingCourseId(null);
      setRejectNote('');
      setNotice(`Rejected "${course.title}".`);
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleVisibility = async (course: AdminCourse) => {
    setError(null);
    setNotice(null);
    setBusyKey(`course-${course.course_id}`);
    try {
      const nextVisible = !course.is_visible;
      await setCourseVisibilityApi(course.course_id, nextVisible);
      setNotice(
        `"${course.title}" is now ${nextVisible ? 'Visible' : 'Hidden'}.`
      );
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusyKey(null);
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'trainers', label: `Trainers (${trainers.length})` },
    { key: 'learners', label: `Learners (${learners.length})` },
    { key: 'courses', label: `Courses (${courses.length})` },
    { key: 'audit', label: 'Audit Logs' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Admin Workspace
            </h1>
            {user && (
              <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-800">
                {user.full_name}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage trainers, learners, course approvals, catalog visibility, and audit history.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void refreshAll()}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setError(null);
              setNotice(null);
            }}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === tab.key
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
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

      {activeTab === 'overview' && overview && (
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Users Total
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {overview.users_total}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Trainers (Active / Inactive)
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {overview.trainers_active}{' '}
                <span className="text-base font-medium text-slate-400">
                  / {overview.trainers_inactive}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Learners (Active / Inactive)
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {overview.learners_active}{' '}
                <span className="text-base font-medium text-slate-400">
                  / {overview.learners_inactive}
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Courses (Pending / Approved / Rejected)
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                <span className="text-amber-600">{overview.courses_pending}</span>{' '}
                / <span className="text-emerald-700">{overview.courses_approved}</span>{' '}
                / <span className="text-rose-700">{overview.courses_rejected}</span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Courses Visible
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-indigo-700">
                {overview.courses_visible}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Enrollments Total
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-slate-900">
                {overview.enrollments_total}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Audit Activity (Last 10)
            </h2>
            {overview.recent_audit.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No audit events recorded yet.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100 text-sm">
                {overview.recent_audit.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                        {entry.action}
                      </span>
                      <span className="ml-2 text-slate-700">
                        {entry.details ?? `${entry.entity_type} #${entry.entity_id ?? ''}`}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {entry.actor_email ?? 'system'} · {formatDate(entry.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {activeTab === 'trainers' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Trainer Directory
            </h2>
            <button
              type="button"
              onClick={openNewTrainer}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              + New Trainer
            </button>
          </div>

          {showTrainerForm && (
            <form
              onSubmit={handleTrainerSubmit}
              className="space-y-4 rounded-xl border border-indigo-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {editingTrainer
                    ? `Edit Trainer: ${editingTrainer.full_name}`
                    : 'Create Trainer Account'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowTrainerForm(false);
                    setEditingTrainer(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={trName}
                    onChange={(e) => setTrName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={trEmail}
                    onChange={(e) => setTrEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Specialization
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="e.g., Data Analytics Trainer"
                    value={trSpecialization}
                    onChange={(e) => setTrSpecialization(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Experience (years, 0–50)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={trExperienceYears}
                    onChange={(e) => setTrExperienceYears(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                {!editingTrainer ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={trPassword}
                      onChange={(e) => setTrPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-2 pt-5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={trActive}
                      onChange={(e) => setTrActive(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active account</span>
                  </label>
                )}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Qualifications ({trQuals.length})
                  </p>
                  <button
                    type="button"
                    onClick={handleAddQualRow}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                  >
                    + Add Skill
                  </button>
                </div>

                {trQuals.map((q, idx) => (
                  <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_150px_110px_auto]">
                    <select
                      value={q.skill_id}
                      onChange={(e) =>
                        setTrQuals((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, skill_id: Number(e.target.value) } : row
                          )
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      {skills.map((s) => (
                        <option key={s.skill_id} value={s.skill_id}>
                          {s.skill_name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={q.proficiency}
                      onChange={(e) =>
                        setTrQuals((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, proficiency: e.target.value as Proficiency }
                              : row
                          )
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      {PROFICIENCIES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={q.years_experience}
                      onChange={(e) =>
                        setTrQuals((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, years_experience: Number(e.target.value) }
                              : row
                          )
                        )
                      }
                      aria-label="Years experience"
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setTrQuals((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={busyKey === 'trainer-form'}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busyKey === 'trainer-form'
                  ? 'Saving...'
                  : editingTrainer
                    ? 'Save Trainer'
                    : 'Create Trainer'}
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Trainer</th>
                    <th className="px-5 py-3 font-semibold">Specialization / Exp</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Qualifications</th>
                    <th className="px-5 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trainers.map((t) => {
                    const pendingCount = t.qualifications.filter(
                      (q) => q.status === 'pending'
                    ).length;
                    return (
                      <tr key={t.user_id} className="align-top hover:bg-slate-50/60">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">
                            {t.full_name}
                          </div>
                          <div className="text-xs text-slate-500">{t.email}</div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="text-sm font-medium text-slate-800">
                            {t.specialization ?? 'General Instructor'}
                          </div>
                          <div className="text-xs text-slate-500 tabular-nums">
                            {t.experience_years ?? 0} yr
                            {t.experience_years === 1 ? '' : 's'} experience
                          </div>
                          {pendingCount > 0 && (
                            <span className="mt-1 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              {pendingCount} pending
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              t.is_active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {t.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="space-y-1.5">
                            {t.qualifications.length === 0 ? (
                              <span className="text-xs text-slate-400">None</span>
                            ) : (
                              t.qualifications.map((q) => {
                                const qKey = `qual-${t.user_id}-${q.skill_id}`;
                                const isRejecting = rejectingQualKey === qKey;
                                return (
                                  <div
                                    key={q.skill_id}
                                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-semibold text-slate-900">
                                          {q.skill_name}
                                        </span>
                                        <span className="text-slate-500">
                                          {q.proficiency} · {q.years_experience}y
                                        </span>
                                        <span
                                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${APPROVAL_BADGE[q.status]}`}
                                        >
                                          {q.status}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1">
                                        {(q.status === 'pending' ||
                                          q.status === 'rejected') && (
                                          <button
                                            type="button"
                                            disabled={busyKey === qKey}
                                            onClick={() =>
                                              void handleDecideTrainerQualification(
                                                t,
                                                q.skill_id,
                                                q.skill_name,
                                                'approve'
                                              )
                                            }
                                            className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                          >
                                            Approve
                                          </button>
                                        )}
                                        {q.status === 'pending' && !isRejecting && (
                                          <button
                                            type="button"
                                            disabled={busyKey === qKey}
                                            onClick={() => {
                                              setRejectingQualKey(qKey);
                                              setQualRejectNote('');
                                            }}
                                            className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                          >
                                            Reject
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {q.status === 'rejected' && q.review_note && (
                                      <p className="mt-1 text-[11px] text-rose-700">
                                        Note: {q.review_note}
                                      </p>
                                    )}

                                    {isRejecting && (
                                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                        <input
                                          type="text"
                                          placeholder="Rejection reason..."
                                          value={qualRejectNote}
                                          onChange={(e) =>
                                            setQualRejectNote(e.target.value)
                                          }
                                          className="flex-1 rounded border border-slate-300 px-2 py-1 text-[11px]"
                                        />
                                        <button
                                          type="button"
                                          disabled={busyKey === qKey}
                                          onClick={() =>
                                            void handleDecideTrainerQualification(
                                              t,
                                              q.skill_id,
                                              q.skill_name,
                                              'reject',
                                              qualRejectNote
                                            )
                                          }
                                          className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                                        >
                                          Confirm Reject
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setRejectingQualKey(null);
                                            setQualRejectNote('');
                                          }}
                                          className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEditTrainer(t)}
                              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `tr-${t.user_id}`}
                              onClick={() => void handleToggleTrainerActive(t)}
                              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${
                                t.is_active
                                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {t.is_active ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'learners' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Learner Directory
            </h2>
            <button
              type="button"
              onClick={openNewLearner}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              + New Learner
            </button>
          </div>

          {showLearnerForm && (
            <form
              onSubmit={handleLearnerSubmit}
              className="space-y-4 rounded-xl border border-indigo-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {editingLearner
                    ? `Edit Learner: ${editingLearner.name}`
                    : 'Create Learner Account'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowLearnerForm(false);
                    setEditingLearner(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              {editingLearner && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Note: Changing a learner&apos;s target role resets their progress baseline (`initial_gap_count`).
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={lrName}
                    onChange={(e) => setLrName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={lrEmail}
                    onChange={(e) => setLrEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Target Role (optional)
                  </label>
                  <select
                    value={lrRoleId}
                    onChange={(e) => setLrRoleId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    <option value="">Unassigned</option>
                    {roles.map((r) => (
                      <option key={r.role_id} value={r.role_id}>
                        {r.role_name}
                      </option>
                    ))}
                  </select>
                </div>
                {!editingLearner ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Password (min 8 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={lrPassword}
                      onChange={(e) => setLrPassword(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-2 pt-5 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={lrActive}
                      onChange={(e) => setLrActive(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Active account</span>
                  </label>
                )}
              </div>

              <button
                type="submit"
                disabled={busyKey === 'learner-form'}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busyKey === 'learner-form'
                  ? 'Saving...'
                  : editingLearner
                    ? 'Save Learner'
                    : 'Create Learner'}
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Name</th>
                    <th className="px-5 py-3 font-semibold">Email</th>
                    <th className="px-5 py-3 font-semibold">Target Role</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {learners.map((l) => (
                    <tr key={l.learner_id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {l.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {l.email ?? '—'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {l.target_role ?? 'Unassigned'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            l.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 bg-slate-100 text-slate-600'
                          }`}
                        >
                          {l.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditLearner(l)}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `lr-${l.learner_id}`}
                            onClick={() => void handleToggleLearnerActive(l)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-50 ${
                              l.is_active
                                ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            }`}
                          >
                            {l.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'courses' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap gap-1">
              {[
                { value: '', label: 'All' },
                { value: 'pending', label: 'Pending' },
                { value: 'approved', label: 'Approved' },
                { value: 'rejected', label: 'Rejected' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setStatusFilter(opt.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === opt.value
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-500">
                Visibility:
              </span>
              <select
                value={visibleFilter}
                onChange={(e) => setVisibleFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value="">All</option>
                <option value="true">Visible</option>
                <option value="false">Hidden</option>
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {courses.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No courses match the selected filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Title</th>
                      <th className="px-4 py-3 font-semibold">Skill</th>
                      <th className="px-4 py-3 font-semibold">Creator</th>
                      <th className="px-4 py-3 font-semibold">Meta</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Visible</th>
                      <th className="px-4 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {courses.map((course) => (
                      <tr key={course.course_id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">
                            {course.title}
                          </p>
                          {course.approval_status === 'rejected' &&
                            course.review_note && (
                              <p className="mt-1 text-xs text-rose-700">
                                Note: {course.review_note}
                              </p>
                            )}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {course.skill_name ?? '—'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {course.creator_name || course.creator_email
                            ? `${course.creator_name ?? ''} (${course.creator_email ?? ''})`
                            : 'System'}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {course.level} · {course.duration_hours}h ·{' '}
                          {course.course_type}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-xs font-semibold capitalize ${APPROVAL_BADGE[course.approval_status]}`}
                          >
                            {course.approval_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {course.is_visible ? 'Visible' : 'Hidden'}
                        </td>
                        <td className="px-4 py-3">
                          {course.approval_status === 'pending' && (
                            <div className="space-y-2">
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyKey === `course-${course.course_id}`}
                                  onClick={() => void handleApproveCourse(course)}
                                  className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingCourseId(course.course_id);
                                    setRejectNote('');
                                  }}
                                  className="rounded bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                >
                                  Reject
                                </button>
                              </div>
                              {rejectingCourseId === course.course_id && (
                                <div className="flex flex-col gap-1.5">
                                  <input
                                    type="text"
                                    value={rejectNote}
                                    onChange={(e) => setRejectNote(e.target.value)}
                                    placeholder="Reason for rejection"
                                    className="w-44 rounded border border-slate-300 px-2 py-1 text-xs"
                                  />
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyKey === `course-${course.course_id}`}
                                      onClick={() => void handleRejectCourse(course)}
                                      className="rounded bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white"
                                    >
                                      Confirm Reject
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRejectingCourseId(null)}
                                      className="rounded border border-slate-300 px-2 py-0.5 text-[11px] text-slate-600"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {course.approval_status === 'rejected' && (
                            <button
                              type="button"
                              disabled={busyKey === `course-${course.course_id}`}
                              onClick={() => void handleApproveCourse(course)}
                              className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                            >
                              Approve
                            </button>
                          )}

                          {course.approval_status === 'approved' && (
                            <button
                              type="button"
                              disabled={busyKey === `course-${course.course_id}`}
                              onClick={() => void handleToggleVisibility(course)}
                              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                            >
                              {course.is_visible ? 'Hide' : 'Show'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'audit' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Limit:</span>
              <select
                value={auditLimit}
                onChange={(e) => setAuditLimit(Number(e.target.value))}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              >
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={200}>200</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() =>
                void loadAudit().catch((err) =>
                  setError(extractApiErrorMessage(err))
                )
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Refresh Logs
            </button>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {auditLogs.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No audit log entries found.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">When</th>
                      <th className="px-4 py-3 font-semibold">Actor</th>
                      <th className="px-4 py-3 font-semibold">Action</th>
                      <th className="px-4 py-3 font-semibold">Entity</th>
                      <th className="px-4 py-3 font-semibold">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditLogs.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50/60">
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatDate(entry.created_at)}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {entry.actor_name ?? entry.actor_email ?? 'system'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-800">
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                          {entry.entity_type}
                          {entry.entity_id !== null ? ` #${entry.entity_id}` : ''}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-700">
                          {entry.details ?? '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
