import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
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
import { useToast } from '../components/Toast';
import { Modal } from '../components/Modal';
import { SkeletonCard, SkeletonTable } from '../components/Skeleton';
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

function actionPillStyle(action: string): string {
  if (action.startsWith('course.')) {
    return 'border-indigo-200 bg-indigo-50 text-indigo-800';
  }
  if (action.startsWith('trainer.')) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  }
  if (action.startsWith('learner.')) {
    return 'border-sky-200 bg-sky-50 text-sky-800';
  }
  return 'border-slate-200 bg-slate-100 text-slate-800';
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString();
}

export function AdminWorkspacePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [trainers, setTrainers] = useState<AdminTrainer[]>([]);
  const [learners, setLearners] = useState<AdminLearner[]>([]);
  const [courses, setCourses] = useState<AdminCourse[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);

  const [initialLoaded, setInitialLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Search filters
  const [trainerSearch, setTrainerSearch] = useState('');
  const [learnerSearch, setLearnerSearch] = useState('');
  const [courseSearch, setCourseSearch] = useState('');

  // Course filters + reject modal
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [visibleFilter, setVisibleFilter] = useState<string>('');
  const [rejectCourseTarget, setRejectCourseTarget] = useState<AdminCourse | null>(null);
  const [rejectCourseNote, setRejectCourseNote] = useState('');

  // Audit limit
  const [auditLimit, setAuditLimit] = useState<number>(100);

  // Trainer modal state
  const [showTrainerModal, setShowTrainerModal] = useState(false);
  const [editingTrainer, setEditingTrainer] = useState<AdminTrainer | null>(null);
  const [trFormError, setTrFormError] = useState<string | null>(null);
  const [trName, setTrName] = useState('');
  const [trEmail, setTrEmail] = useState('');
  const [trPassword, setTrPassword] = useState('');
  const [trSpecialization, setTrSpecialization] = useState('');
  const [trExperienceYears, setTrExperienceYears] = useState('0');
  const [trActive, setTrActive] = useState(true);
  const [trQuals, setTrQuals] = useState<AdminQualificationInput[]>([]);

  // Qualification reject modal state
  const [rejectQualTarget, setRejectQualTarget] = useState<{
    trainer: AdminTrainer;
    skillId: number;
    skillName: string;
  } | null>(null);
  const [qualRejectNote, setQualRejectNote] = useState('');

  // Learner modal state
  const [showLearnerModal, setShowLearnerModal] = useState(false);
  const [editingLearner, setEditingLearner] = useState<AdminLearner | null>(null);
  const [lrFormError, setLrFormError] = useState<string | null>(null);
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
      setInitialLoaded(true);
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
    if (!initialLoaded) return;
    void loadCourses().catch((err) => setError(extractApiErrorMessage(err)));
  }, [loadCourses, initialLoaded]);

  useEffect(() => {
    if (!initialLoaded) return;
    void loadAudit().catch((err) => setError(extractApiErrorMessage(err)));
  }, [loadAudit, initialLoaded]);

  const filteredTrainers = useMemo(() => {
    const q = trainerSearch.trim().toLowerCase();
    if (!q) return trainers;
    return trainers.filter(
      (t) =>
        t.full_name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        (t.specialization ?? '').toLowerCase().includes(q)
    );
  }, [trainers, trainerSearch]);

  const filteredLearners = useMemo(() => {
    const q = learnerSearch.trim().toLowerCase();
    if (!q) return learners;
    return learners.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        (l.email ?? '').toLowerCase().includes(q) ||
        (l.target_role ?? '').toLowerCase().includes(q)
    );
  }, [learners, learnerSearch]);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.skill_name ?? '').toLowerCase().includes(q) ||
        (c.creator_name ?? '').toLowerCase().includes(q)
    );
  }, [courses, courseSearch]);

  // --- Trainer Handlers ---
  const openNewTrainer = () => {
    setEditingTrainer(null);
    setTrFormError(null);
    setTrName('');
    setTrEmail('');
    setTrPassword('');
    setTrSpecialization('');
    setTrExperienceYears('0');
    setTrActive(true);
    setTrQuals(
      skills.length > 0
        ? [
            {
              skill_id: skills[0].skill_id,
              proficiency: 'Intermediate',
              years_experience: 2,
            },
          ]
        : []
    );
    setShowTrainerModal(true);
  };

  const openEditTrainer = (trainer: AdminTrainer) => {
    setEditingTrainer(trainer);
    setTrFormError(null);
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
    setShowTrainerModal(true);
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
    setTrFormError(null);
    setNotice(null);

    const expYears = Number(trExperienceYears);
    const trimmedSpec = trSpecialization.trim();
    if (!Number.isInteger(expYears) || expYears < 0 || expYears > 50) {
      setTrFormError('Experience years must be an integer between 0 and 50.');
      return;
    }
    if (trimmedSpec.length > 0 && trimmedSpec.length < 2) {
      setTrFormError('Specialization must be at least 2 characters.');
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
        const msg = `Updated trainer "${trEmail.trim().toLowerCase()}".`;
        setNotice(msg);
        toast.success(msg);
      } else {
        await createAdminTrainerApi({
          full_name: trName.trim(),
          email: trEmail.trim().toLowerCase(),
          password: trPassword,
          specialization: trimmedSpec || undefined,
          experience_years: expYears,
          qualifications: trQuals,
        });
        const msg = `Created trainer "${trEmail.trim().toLowerCase()}".`;
        setNotice(msg);
        toast.success(msg);
      }
      setShowTrainerModal(false);
      setEditingTrainer(null);
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setTrFormError(message);
      toast.error(message);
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
      const msg = `Trainer "${trainer.email}" ${nextActive ? 'activated' : 'deactivated'}.`;
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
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
      setRejectQualTarget(null);
      setQualRejectNote('');
      const msg =
        decision === 'approve'
          ? `Approved "${skillName}" for ${trainer.full_name}.`
          : `Rejected "${skillName}" for ${trainer.full_name}.`;
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadTrainers(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setBusyKey(null);
    }
  };

  // --- Learner Handlers ---
  const openNewLearner = () => {
    setEditingLearner(null);
    setLrFormError(null);
    setLrName('');
    setLrEmail('');
    setLrPassword('');
    setLrRoleId('');
    setLrActive(true);
    setShowLearnerModal(true);
  };

  const openEditLearner = (learner: AdminLearner) => {
    setEditingLearner(learner);
    setLrFormError(null);
    setLrName(learner.name);
    setLrEmail(learner.email ?? '');
    setLrPassword('');
    setLrRoleId(
      learner.target_role_id !== null ? String(learner.target_role_id) : ''
    );
    setLrActive(learner.is_active);
    setShowLearnerModal(true);
  };

  const handleLearnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLrFormError(null);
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
        const msg = `Updated learner "${lrName.trim()}".`;
        setNotice(msg);
        toast.success(msg);
      } else {
        await createAdminLearnerApi({
          full_name: lrName.trim(),
          email: lrEmail.trim().toLowerCase(),
          password: lrPassword,
          target_role_id: parsedRoleId,
        });
        const msg = `Created learner "${lrName.trim()}".`;
        setNotice(msg);
        toast.success(msg);
      }
      setShowLearnerModal(false);
      setEditingLearner(null);
      await Promise.all([loadLearners(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setLrFormError(message);
      toast.error(message);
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
      const msg = `Learner "${learner.name}" ${nextActive ? 'activated' : 'deactivated'}.`;
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadLearners(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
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
      const msg = `Approved "${course.title}" (now visible to learners).`;
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleConfirmRejectCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!rejectCourseTarget) return;
    setError(null);
    setNotice(null);
    setBusyKey(`course-${rejectCourseTarget.course_id}`);
    try {
      await setCourseApprovalApi(rejectCourseTarget.course_id, {
        decision: 'reject',
        note: rejectCourseNote.trim() || undefined,
      });
      const msg = `Rejected "${rejectCourseTarget.title}".`;
      setRejectCourseTarget(null);
      setRejectCourseNote('');
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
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
      const msg = `"${course.title}" is now ${nextVisible ? 'Visible' : 'Hidden'}.`;
      setNotice(msg);
      toast.success(msg);
      await Promise.all([loadCourses(), loadOverview(), loadAudit()]);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setBusyKey(null);
    }
  };

  const tabs: {
    key: TabKey;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }[] = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'trainers', label: 'Trainers', icon: Users, count: trainers.length },
    {
      key: 'learners',
      label: 'Learners',
      icon: GraduationCap,
      count: learners.length,
    },
    { key: 'courses', label: 'Courses', icon: BookOpen, count: courses.length },
    { key: 'audit', label: 'Audit Logs', icon: ScrollText },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Admin Workspaces
            </h1>
            {user && (
              <span className="lms-badge border-violet-200 bg-violet-50 text-violet-800">
                {user.full_name}
              </span>
            )}
            <span className="lms-badge border-amber-200 bg-amber-50 text-amber-800 uppercase">
              Admin
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage trainers, learners, course approvals, catalog visibility, and audit history.
          </p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void refreshAll()}
          className="lms-btn-secondary"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200/80 bg-white p-1.5 shadow-card">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setActiveTab(tab.key);
                setError(null);
                setNotice(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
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
              onClick={() => void refreshAll()}
              className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-semibold text-rose-700 underline hover:text-rose-900"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </div>
      )}

      {!initialLoaded && loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
          </div>
          <SkeletonTable rows={4} columns={4} />
        </div>
      ) : (
        <>
          {activeTab === 'overview' && overview && (
            <section className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Users Total
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                      {overview.users_total}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Trainers (Active / Inactive)
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                      {overview.trainers_active}{' '}
                      <span className="text-base font-medium text-slate-400">
                        / {overview.trainers_inactive}
                      </span>
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                    <Users className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Learners (Active / Inactive)
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                      {overview.learners_active}{' '}
                      <span className="text-base font-medium text-slate-400">
                        / {overview.learners_inactive}
                      </span>
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                    <GraduationCap className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Courses (Pending / Approved / Rejected)
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums">
                      <span className="text-amber-600">{overview.courses_pending}</span>{' '}
                      <span className="text-slate-300">/</span>{' '}
                      <span className="text-emerald-700">{overview.courses_approved}</span>{' '}
                      <span className="text-slate-300">/</span>{' '}
                      <span className="text-rose-700">{overview.courses_rejected}</span>
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                    <BookOpen className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Courses Visible
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-violet-700">
                      {overview.courses_visible}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <Eye className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="lms-card flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Enrollments Total
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                      {overview.enrollments_total}
                    </p>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                    <ScrollText className="h-5 w-5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="lms-card">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Audit Activity (Last 10)
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit')}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View all &rarr;
                  </button>
                </div>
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
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`lms-badge font-mono ${actionPillStyle(entry.action)}`}
                          >
                            {entry.action}
                          </span>
                          <span className="text-slate-700">
                            {entry.details ??
                              `${entry.entity_type} #${entry.entity_id ?? ''}`}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">
                          {entry.actor_email ?? 'system'} ·{' '}
                          {formatDate(entry.created_at)}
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
              <div className="lms-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="relative w-full max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={trainerSearch}
                    onChange={(e) => setTrainerSearch(e.target.value)}
                    placeholder="Search trainer name, email, or specialization..."
                    className="lms-input pl-9"
                  />
                </div>
                <button
                  type="button"
                  onClick={openNewTrainer}
                  className="lms-btn-primary text-xs"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Trainer</span>
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Trainer</th>
                        <th className="px-5 py-3 font-semibold">
                          Specialization / Exp
                        </th>
                        <th className="px-5 py-3 font-semibold">Status</th>
                        <th className="px-5 py-3 font-semibold">Qualifications</th>
                        <th className="px-5 py-3 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredTrainers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-sm text-slate-500"
                          >
                            No trainers match the search query.
                          </td>
                        </tr>
                      ) : (
                        filteredTrainers.map((t) => {
                          const pendingCount = t.qualifications.filter(
                            (q) => q.status === 'pending'
                          ).length;
                          return (
                            <tr
                              key={t.user_id}
                              className="align-top hover:bg-slate-50/60"
                            >
                              <td className="px-5 py-3.5">
                                <div className="font-semibold text-slate-900">
                                  {t.full_name}
                                </div>
                                <div className="text-xs text-slate-500">
                                  {t.email}
                                </div>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="text-sm font-medium text-slate-800">
                                  {t.specialization ?? 'General Instructor'}
                                </div>
                                <div className="text-xs tabular-nums text-slate-500">
                                  {t.experience_years ?? 0} yr
                                  {t.experience_years === 1 ? '' : 's'} experience
                                </div>
                                {pendingCount > 0 && (
                                  <span className="lms-badge mt-1.5 border-amber-200 bg-amber-50 text-amber-800">
                                    {pendingCount} pending
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`lms-badge ${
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
                                    <span className="text-xs text-slate-400">
                                      None
                                    </span>
                                  ) : (
                                    t.qualifications.map((q) => {
                                      const qKey = `qual-${t.user_id}-${q.skill_id}`;
                                      return (
                                        <div
                                          key={q.skill_id}
                                          className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-xs"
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
                                                className={`lms-badge capitalize ${APPROVAL_BADGE[q.status]}`}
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
                                                  className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-50"
                                                >
                                                  <Check className="h-3 w-3" aria-hidden="true" />
                                                  <span>
                                                    {q.status === 'rejected'
                                                      ? 'Re-approve'
                                                      : 'Approve'}
                                                  </span>
                                                </button>
                                              )}
                                              {q.status === 'pending' && (
                                                <button
                                                  type="button"
                                                  disabled={busyKey === qKey}
                                                  onClick={() => {
                                                    setRejectQualTarget({
                                                      trainer: t,
                                                      skillId: q.skill_id,
                                                      skillName: q.skill_name,
                                                    });
                                                    setQualRejectNote('');
                                                  }}
                                                  className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                >
                                                  <X className="h-3 w-3" aria-hidden="true" />
                                                  <span>Reject</span>
                                                </button>
                                              )}
                                            </div>
                                          </div>
                                          {q.status === 'rejected' &&
                                            q.review_note && (
                                              <p className="mt-1 text-[11px] text-rose-700">
                                                Note: {q.review_note}
                                              </p>
                                            )}
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditTrainer(t)}
                                    className="lms-btn-secondary py-1 px-2.5 text-xs"
                                  >
                                    <Pencil className="h-3 w-3" aria-hidden="true" />
                                    <span>Edit</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `tr-${t.user_id}`}
                                    onClick={() => void handleToggleTrainerActive(t)}
                                    className={
                                      t.is_active
                                        ? 'lms-btn-danger py-1 px-2.5 text-xs'
                                        : 'lms-btn border border-emerald-200 bg-emerald-50 py-1 px-2.5 text-xs text-emerald-700 hover:bg-emerald-100'
                                    }
                                  >
                                    {t.is_active ? 'Deactivate' : 'Activate'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'learners' && (
            <section className="space-y-4">
              <div className="lms-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="relative w-full max-w-sm">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={learnerSearch}
                    onChange={(e) => setLearnerSearch(e.target.value)}
                    placeholder="Search learner name, email, or role..."
                    className="lms-input pl-9"
                  />
                </div>
                <button
                  type="button"
                  onClick={openNewLearner}
                  className="lms-btn-primary text-xs"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Learner</span>
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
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
                      {filteredLearners.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-sm text-slate-500"
                          >
                            No learners match the search query.
                          </td>
                        </tr>
                      ) : (
                        filteredLearners.map((l) => (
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
                                className={`lms-badge ${
                                  l.is_active
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {l.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex flex-wrap gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditLearner(l)}
                                  className="lms-btn-secondary py-1 px-2.5 text-xs"
                                >
                                  <Pencil className="h-3 w-3" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `lr-${l.learner_id}`}
                                  onClick={() => void handleToggleLearnerActive(l)}
                                  className={
                                    l.is_active
                                      ? 'lms-btn-danger py-1 px-2.5 text-xs'
                                      : 'lms-btn border border-emerald-200 bg-emerald-50 py-1 px-2.5 text-xs text-emerald-700 hover:bg-emerald-100'
                                  }
                                >
                                  {l.is_active ? 'Deactivate' : 'Activate'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'courses' && (
            <section className="space-y-4">
              <div className="lms-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex flex-wrap items-center gap-3">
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
                            ? 'bg-violet-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Search title or skill..."
                      className="lms-input py-1.5 pl-9 text-xs"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    Visibility:
                  </span>
                  <select
                    aria-label="Filter by visibility"
                    value={visibleFilter}
                    onChange={(e) => setVisibleFilter(e.target.value)}
                    className="lms-input w-auto py-1.5 text-xs font-medium"
                  >
                    <option value="">All</option>
                    <option value="true">Visible</option>
                    <option value="false">Hidden</option>
                  </select>
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                {filteredCourses.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No courses match the selected filters.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[780px] text-left text-sm">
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
                        {filteredCourses.map((course) => (
                          <tr
                            key={course.course_id}
                            className="hover:bg-slate-50/60"
                          >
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
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                              {course.level} · {course.duration_hours}h ·{' '}
                              {course.course_type}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`lms-badge capitalize ${APPROVAL_BADGE[course.approval_status]}`}
                              >
                                {course.approval_status}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`lms-badge ${
                                  course.is_visible
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {course.is_visible ? 'Visible' : 'Hidden'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              {course.approval_status === 'pending' && (
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={
                                      busyKey === `course-${course.course_id}`
                                    }
                                    onClick={() => void handleApproveCourse(course)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectCourseTarget(course);
                                      setRejectCourseNote('');
                                    }}
                                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}

                              {course.approval_status === 'rejected' && (
                                <button
                                  type="button"
                                  disabled={
                                    busyKey === `course-${course.course_id}`
                                  }
                                  onClick={() => void handleApproveCourse(course)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                  Approve
                                </button>
                              )}

                              {course.approval_status === 'approved' && (
                                <button
                                  type="button"
                                  disabled={
                                    busyKey === `course-${course.course_id}`
                                  }
                                  onClick={() =>
                                    void handleToggleVisibility(course)
                                  }
                                  className="lms-btn-secondary py-1 px-2.5 text-xs"
                                >
                                  {course.is_visible ? (
                                    <>
                                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Hide</span>
                                    </>
                                  ) : (
                                    <>
                                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                      <span>Show</span>
                                    </>
                                  )}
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
              <div className="lms-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    Limit:
                  </span>
                  <select
                    aria-label="Audit log limit"
                    value={auditLimit}
                    onChange={(e) => setAuditLimit(Number(e.target.value))}
                    className="lms-input w-auto py-1.5 text-xs font-medium"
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
                  className="lms-btn-secondary py-1.5 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Refresh Logs</span>
                </button>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                {auditLogs.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No audit log entries found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[700px] text-left text-sm">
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
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                              {formatDate(entry.created_at)}
                            </td>
                            <td className="px-4 py-3">
                              <span className="lms-badge border-slate-200 bg-slate-50 text-slate-700">
                                {entry.actor_name ?? entry.actor_email ?? 'system'}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`lms-badge font-mono ${actionPillStyle(entry.action)}`}
                              >
                                {entry.action}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                              {entry.entity_type}
                              {entry.entity_id !== null
                                ? ` #${entry.entity_id}`
                                : ''}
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
        </>
      )}

      {/* Trainer Create / Edit Modal */}
      <Modal
        open={showTrainerModal}
        title={
          editingTrainer
            ? `Edit Trainer: ${editingTrainer.full_name}`
            : 'Create Trainer Account'
        }
        subtitle="Admin-saved qualifications are stored as approved."
        onClose={() => {
          setShowTrainerModal(false);
          setEditingTrainer(null);
          setTrFormError(null);
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowTrainerModal(false);
                setEditingTrainer(null);
                setTrFormError(null);
              }}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-trainer-form"
              disabled={busyKey === 'trainer-form'}
              className="lms-btn-primary py-1.5 text-xs"
            >
              {busyKey === 'trainer-form' && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {busyKey === 'trainer-form'
                  ? 'Saving...'
                  : editingTrainer
                    ? 'Save Trainer'
                    : 'Create Trainer'}
              </span>
            </button>
          </>
        }
      >
        <form id="admin-trainer-form" onSubmit={handleTrainerSubmit} className="space-y-4">
          {trFormError && (
            <div
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              role="alert"
            >
              {trFormError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="tr-name" className="lms-label">
                Full Name
              </label>
              <input
                id="tr-name"
                type="text"
                required
                value={trName}
                onChange={(e) => setTrName(e.target.value)}
                className="lms-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="tr-email" className="lms-label">
                Email
              </label>
              <input
                id="tr-email"
                type="email"
                required
                value={trEmail}
                onChange={(e) => setTrEmail(e.target.value)}
                className="lms-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="tr-spec" className="lms-label">
                Specialization
              </label>
              <input
                id="tr-spec"
                type="text"
                maxLength={120}
                placeholder="e.g., Data Analytics Trainer"
                value={trSpecialization}
                onChange={(e) => setTrSpecialization(e.target.value)}
                className="lms-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="tr-exp" className="lms-label">
                Experience (years, 0–50)
              </label>
              <input
                id="tr-exp"
                type="number"
                min={0}
                max={50}
                value={trExperienceYears}
                onChange={(e) => setTrExperienceYears(e.target.value)}
                className="lms-input mt-1 tabular-nums"
              />
            </div>
            {!editingTrainer ? (
              <div className="sm:col-span-2">
                <label htmlFor="tr-password" className="lms-label">
                  Password (min 8 chars)
                </label>
                <input
                  id="tr-password"
                  type="password"
                  required
                  minLength={8}
                  value={trPassword}
                  onChange={(e) => setTrPassword(e.target.value)}
                  className="lms-input mt-1"
                />
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={trActive}
                  onChange={(e) => setTrActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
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
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Skill</span>
              </button>
            </div>

            {trQuals.map((q, idx) => (
              <div
                key={idx}
                className="grid gap-2 sm:grid-cols-[1fr_140px_90px_auto]"
              >
                <select
                  aria-label="Skill"
                  value={q.skill_id}
                  onChange={(e) =>
                    setTrQuals((prev) =>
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
                    setTrQuals((prev) =>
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
                  min={0}
                  max={50}
                  aria-label="Years experience"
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
                  className="lms-input py-1.5 text-xs tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Remove qualification row"
                  onClick={() =>
                    setTrQuals((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </form>
      </Modal>

      {/* Learner Create / Edit Modal */}
      <Modal
        open={showLearnerModal}
        title={
          editingLearner
            ? `Edit Learner: ${editingLearner.name}`
            : 'Create Learner Account'
        }
        onClose={() => {
          setShowLearnerModal(false);
          setEditingLearner(null);
          setLrFormError(null);
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setShowLearnerModal(false);
                setEditingLearner(null);
                setLrFormError(null);
              }}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-learner-form"
              disabled={busyKey === 'learner-form'}
              className="lms-btn-primary py-1.5 text-xs"
            >
              {busyKey === 'learner-form' && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {busyKey === 'learner-form'
                  ? 'Saving...'
                  : editingLearner
                    ? 'Save Learner'
                    : 'Create Learner'}
              </span>
            </button>
          </>
        }
      >
        <form id="admin-learner-form" onSubmit={handleLearnerSubmit} className="space-y-4">
          {lrFormError && (
            <div
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              role="alert"
            >
              {lrFormError}
            </div>
          )}

          {editingLearner && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Changing target role resets progress baseline.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lr-name" className="lms-label">
                Full Name
              </label>
              <input
                id="lr-name"
                type="text"
                required
                value={lrName}
                onChange={(e) => setLrName(e.target.value)}
                className="lms-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="lr-email" className="lms-label">
                Email
              </label>
              <input
                id="lr-email"
                type="email"
                required
                value={lrEmail}
                onChange={(e) => setLrEmail(e.target.value)}
                className="lms-input mt-1"
              />
            </div>
            <div>
              <label htmlFor="lr-role" className="lms-label">
                Target Role (optional)
              </label>
              <select
                id="lr-role"
                value={lrRoleId}
                onChange={(e) => setLrRoleId(e.target.value)}
                className="lms-input mt-1"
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
                <label htmlFor="lr-password" className="lms-label">
                  Password (min 8 chars)
                </label>
                <input
                  id="lr-password"
                  type="password"
                  required
                  minLength={8}
                  value={lrPassword}
                  onChange={(e) => setLrPassword(e.target.value)}
                  className="lms-input mt-1"
                />
              </div>
            ) : (
              <label className="inline-flex items-center gap-2 pt-5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={lrActive}
                  onChange={(e) => setLrActive(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span>Active account</span>
              </label>
            )}
          </div>
        </form>
      </Modal>

      {/* Reject Qualification Modal */}
      <Modal
        open={rejectQualTarget !== null}
        size="sm"
        title={
          rejectQualTarget
            ? `Reject Qualification: ${rejectQualTarget.skillName}`
            : 'Reject Qualification'
        }
        subtitle={
          rejectQualTarget ? `Trainer: ${rejectQualTarget.trainer.full_name}` : undefined
        }
        onClose={() => {
          setRejectQualTarget(null);
          setQualRejectNote('');
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setRejectQualTarget(null);
                setQualRejectNote('');
              }}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={
                !rejectQualTarget ||
                busyKey ===
                  `qual-${rejectQualTarget.trainer.user_id}-${rejectQualTarget.skillId}`
              }
              onClick={() => {
                if (!rejectQualTarget) return;
                void handleDecideTrainerQualification(
                  rejectQualTarget.trainer,
                  rejectQualTarget.skillId,
                  rejectQualTarget.skillName,
                  'reject',
                  qualRejectNote
                );
              }}
              className="lms-btn bg-rose-600 py-1.5 text-xs text-white hover:bg-rose-700"
            >
              Confirm Reject
            </button>
          </>
        }
      >
        <div>
          <label htmlFor="qual-reject-note" className="lms-label">
            Review note (shown to trainer)
          </label>
          <textarea
            id="qual-reject-note"
            rows={3}
            placeholder="e.g., Please attach certification"
            value={qualRejectNote}
            onChange={(e) => setQualRejectNote(e.target.value)}
            className="lms-input mt-1"
          />
        </div>
      </Modal>

      {/* Reject Course Modal */}
      <Modal
        open={rejectCourseTarget !== null}
        size="sm"
        title={
          rejectCourseTarget
            ? `Reject Course: ${rejectCourseTarget.title}`
            : 'Reject Course'
        }
        onClose={() => {
          setRejectCourseTarget(null);
          setRejectCourseNote('');
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setRejectCourseTarget(null);
                setRejectCourseNote('');
              }}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="reject-course-form"
              disabled={
                !rejectCourseTarget ||
                busyKey === `course-${rejectCourseTarget.course_id}`
              }
              className="lms-btn bg-rose-600 py-1.5 text-xs text-white hover:bg-rose-700"
            >
              Confirm Reject
            </button>
          </>
        }
      >
        <form id="reject-course-form" onSubmit={handleConfirmRejectCourse}>
          <label htmlFor="course-reject-note" className="lms-label">
            Review note (optional)
          </label>
          <textarea
            id="course-reject-note"
            rows={3}
            placeholder="Reason for rejection"
            value={rejectCourseNote}
            onChange={(e) => setRejectCourseNote(e.target.value)}
            className="lms-input mt-1"
          />
        </form>
      </Modal>
    </div>
  );
}
