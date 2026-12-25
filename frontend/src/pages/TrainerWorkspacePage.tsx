import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  assignCourseApi,
  createTrainerCourseApi,
  downloadReportPdfApi,
  extractApiErrorMessage,
  fetchReport,
  getAssignableCoursesApi,
  getTrainerCoursesApi,
  getTrainerLearnersApi,
  getTrainerProfileApi,
  updateTrainerCourseApi,
} from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';
import { Modal, SlideOver } from '../components/Modal';
import { ProgressBar } from '../components/ProgressBar';
import { SkillTag } from '../components/SkillTag';
import { SkeletonCard, SkeletonTable } from '../components/Skeleton';
import type {
  ApprovalStatus,
  AssignableCourse,
  CourseType,
  CourseWritePayload,
  LearnerReport,
  Proficiency,
  TrainerCourse,
  TrainerLearner,
  TrainerQualification,
} from '../types';

type TabKey = 'learners' | 'qualifications' | 'courses' | 'assign';
type CourseStatusFilter = 'all' | ApprovalStatus;

const PROFICIENCY_RANK: Record<Proficiency, number> = {
  Beginner: 1,
  Intermediate: 2,
  Advanced: 3,
};

const LEVEL_OPTIONS: Proficiency[] = ['Beginner', 'Intermediate', 'Advanced'];

const APPROVAL_STYLES: Record<ApprovalStatus, string> = {
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  approved: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  rejected: 'border-rose-200 bg-rose-50 text-rose-800',
};

const QUAL_LEVEL_STYLES: Record<Proficiency, string> = {
  Beginner: 'border-sky-200 bg-sky-50 text-sky-700',
  Intermediate: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  Advanced: 'border-violet-200 bg-violet-50 text-violet-700',
};

interface CourseFormState {
  title: string;
  skill_id: number;
  level: Proficiency;
  duration_hours: string;
  course_type: CourseType;
  description: string;
  pass_threshold: string;
}

const EMPTY_FORM: CourseFormState = {
  title: '',
  skill_id: 0,
  level: 'Beginner',
  duration_hours: '6',
  course_type: 'core',
  description: '',
  pass_threshold: '60',
};

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString();
}

export function TrainerWorkspacePage() {
  const { user } = useAuth();
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<TabKey>('learners');

  const [learners, setLearners] = useState<TrainerLearner[]>([]);
  const [specialization, setSpecialization] = useState<string | null>(null);
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [qualifications, setQualifications] = useState<TrainerQualification[]>([]);
  const [courses, setCourses] = useState<TrainerCourse[]>([]);
  const [assignableCourses, setAssignableCourses] = useState<AssignableCourse[]>([]);

  const [initialLoaded, setInitialLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Learner Progress tab state
  const [searchText, setSearchText] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [drawerLearner, setDrawerLearner] = useState<TrainerLearner | null>(null);
  const [drawerReport, setDrawerReport] = useState<LearnerReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [pdfDownloadingId, setPdfDownloadingId] = useState<number | null>(null);

  // My Courses tab & modal state
  const [courseSearch, setCourseSearch] = useState('');
  const [courseStatusFilter, setCourseStatusFilter] =
    useState<CourseStatusFilter>('all');
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState<TrainerCourse | null>(null);
  const [courseForm, setCourseForm] = useState<CourseFormState>(EMPTY_FORM);
  const [courseFormError, setCourseFormError] = useState<string | null>(null);
  const [savingCourse, setSavingCourse] = useState(false);

  // Assign Course state
  const [selectedCourseId, setSelectedCourseId] = useState<number>(0);
  const [selectedLearnerId, setSelectedLearnerId] = useState<number>(0);
  const [assigning, setAssigning] = useState(false);

  const loadLearners = useCallback(async () => {
    const data = await getTrainerLearnersApi();
    setLearners(data);
    setSelectedLearnerId((prev) => {
      if (prev && data.some((l) => l.learner_id === prev && l.is_active)) {
        return prev;
      }
      return data.find((l) => l.is_active)?.learner_id ?? 0;
    });
  }, []);

  const loadQualifications = useCallback(async () => {
    const profile = await getTrainerProfileApi();
    setSpecialization(profile.specialization);
    setExperienceYears(profile.experience_years);
    setQualifications(profile.qualifications);
    const approved = profile.qualifications.filter((q) => q.status === 'approved');
    setCourseForm((prev) => {
      if (approved.some((q) => q.skill_id === prev.skill_id)) {
        return prev;
      }
      return { ...prev, skill_id: approved[0]?.skill_id ?? 0 };
    });
  }, []);

  const loadCourses = useCallback(async () => {
    const data = await getTrainerCoursesApi();
    setCourses(data);
  }, []);

  const loadAssignable = useCallback(async () => {
    const data = await getAssignableCoursesApi();
    setAssignableCourses(data);
    setSelectedCourseId((prev) =>
      prev && data.some((c) => c.course_id === prev)
        ? prev
        : data[0]?.course_id ?? 0
    );
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([
        loadLearners(),
        loadQualifications(),
        loadCourses(),
        loadAssignable(),
      ]);
      setInitialLoaded(true);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [loadLearners, loadQualifications, loadCourses, loadAssignable]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const activeLearners = useMemo(
    () => learners.filter((l) => l.is_active),
    [learners]
  );

  const filteredLearners = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return learners.filter((item) => {
      if (!showInactive && !item.is_active) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [learners, searchText, showInactive]);

  const approvedQualifications = useMemo(
    () => qualifications.filter((q) => q.status === 'approved'),
    [qualifications]
  );

  const pendingQualificationsCount = useMemo(
    () => qualifications.filter((q) => q.status === 'pending').length,
    [qualifications]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter((course) => {
      if (
        courseStatusFilter !== 'all' &&
        course.approval_status !== courseStatusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        (course.skill_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [courses, courseSearch, courseStatusFilter]);

  const selectedQualification = useMemo(
    () =>
      approvedQualifications.find((q) => q.skill_id === courseForm.skill_id) ??
      null,
    [approvedQualifications, courseForm.skill_id]
  );

  const levelExceedsQualification = Boolean(
    selectedQualification &&
      PROFICIENCY_RANK[courseForm.level] >
        PROFICIENCY_RANK[selectedQualification.proficiency]
  );

  const selectedAssignCourse = useMemo(
    () => assignableCourses.find((c) => c.course_id === selectedCourseId) ?? null,
    [assignableCourses, selectedCourseId]
  );

  const selectedAssignLearner = useMemo(
    () => learners.find((l) => l.learner_id === selectedLearnerId) ?? null,
    [learners, selectedLearnerId]
  );

  const handleOpenLearnerDrawer = async (learner: TrainerLearner) => {
    setDrawerLearner(learner);
    setDrawerReport(null);
    setReportError(null);
    setReportLoading(true);
    try {
      const rep = await fetchReport(learner.learner_id);
      setDrawerReport(rep);
    } catch (err) {
      setReportError(extractApiErrorMessage(err));
    } finally {
      setReportLoading(false);
    }
  };

  const handleCloseDrawer = () => {
    setDrawerLearner(null);
    setDrawerReport(null);
    setReportError(null);
  };

  const handleDownloadPdf = async (learnerId: number) => {
    setPdfDownloadingId(learnerId);
    setReportError(null);
    try {
      const blob = await downloadReportPdfApi(learnerId);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `smartlms_report_${learnerId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded smartlms_report_${learnerId}.pdf.`);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setReportError(message);
      toast.error(`PDF download failed: ${message}`);
    } finally {
      setPdfDownloadingId(null);
    }
  };

  const openNewCourseModal = () => {
    setEditingCourse(null);
    setCourseForm({
      ...EMPTY_FORM,
      skill_id: approvedQualifications[0]?.skill_id ?? 0,
    });
    setCourseFormError(null);
    setShowCourseModal(true);
    setError(null);
    setNotice(null);
  };

  const openEditCourseModal = (course: TrainerCourse) => {
    if (course.approval_status === 'approved') return;
    setEditingCourse(course);
    setCourseForm({
      title: course.title,
      skill_id: course.skill_id,
      level: course.level,
      duration_hours: String(course.duration_hours),
      course_type: course.course_type,
      description: course.description ?? '',
      pass_threshold: String(course.pass_threshold ?? 60),
    });
    setCourseFormError(null);
    setShowCourseModal(true);
    setError(null);
    setNotice(null);
  };

  const closeCourseModal = () => {
    setShowCourseModal(false);
    setEditingCourse(null);
    setCourseFormError(null);
  };

  const handleCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCourseFormError(null);
    setNotice(null);

    const duration = Number(courseForm.duration_hours);
    const threshold = Number(courseForm.pass_threshold);
    if (!courseForm.title.trim()) {
      setCourseFormError('Course title is required.');
      return;
    }
    if (!Number.isInteger(duration) || duration < 1 || duration > 200) {
      setCourseFormError('Duration hours must be an integer between 1 and 200.');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) {
      setCourseFormError('Pass threshold must be an integer between 0 and 100.');
      return;
    }

    const payload: CourseWritePayload = {
      title: courseForm.title.trim(),
      skill_id: courseForm.skill_id,
      level: courseForm.level,
      duration_hours: duration,
      course_type: courseForm.course_type,
      description: courseForm.description.trim() || undefined,
      pass_threshold: threshold,
    };

    setSavingCourse(true);
    try {
      if (editingCourse) {
        await updateTrainerCourseApi(editingCourse.course_id, payload);
        const msg =
          editingCourse.approval_status === 'rejected'
            ? `Resubmitted "${payload.title}" for Admin approval (pending).`
            : `Updated "${payload.title}".`;
        setNotice(msg);
        toast.success(msg);
      } else {
        await createTrainerCourseApi(payload);
        const msg = `Submitted "${payload.title}" for Admin approval (pending, hidden).`;
        setNotice(msg);
        toast.success(msg);
      }
      closeCourseModal();
      await loadCourses();
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setCourseFormError(message);
      toast.error(message);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !selectedLearnerId) return;
    setError(null);
    setNotice(null);
    setAssigning(true);
    try {
      const result = await assignCourseApi(selectedLearnerId, selectedCourseId);
      const msg = result.created
        ? `Assigned course #${result.course_id} to learner #${selectedLearnerId} (${result.status}).`
        : `Already enrolled — learner #${selectedLearnerId} already has course #${result.course_id} (${result.status}).`;
      setNotice(msg);
      if (result.created) {
        toast.success(msg);
      } else {
        toast.info(msg);
      }
      await loadLearners();
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setError(message);
      toast.error(message);
    } finally {
      setAssigning(false);
    }
  };

  const tabs: { key: TabKey; label: string; icon: typeof Users; count?: number }[] = [
    { key: 'learners', label: 'Learner Progress', icon: Users },
    {
      key: 'qualifications',
      label: 'Qualifications',
      icon: Award,
      count: qualifications.length,
    },
    {
      key: 'courses',
      label: 'My Courses',
      icon: BookOpen,
      count: courses.length,
    },
    { key: 'assign', label: 'Assign Course', icon: UserPlus },
  ];

  const verifiedDrawerSkills = (drawerReport?.current_skills ?? []).filter(
    (s) => s.verified
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Trainer Workspace
            </h1>
            {user && (
              <span className="lms-badge border-emerald-200 bg-emerald-50 text-emerald-800">
                {user.full_name}
              </span>
            )}
            {specialization && (
              <span className="lms-badge border-teal-200 bg-teal-50 text-teal-800">
                {specialization}
              </span>
            )}
            <span className="lms-badge border-slate-200 bg-white text-slate-700 tabular-nums">
              {experienceYears} yr{experienceYears === 1 ? '' : 's'} experience
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track learner progress, manage your submitted courses, and assign approved training.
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

      {pendingQualificationsCount > 0 && (
        <div
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="status"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            Your {pendingQualificationsCount} requested qualification
            {pendingQualificationsCount === 1 ? ' is' : 's are'} pending Admin approval. Course authoring and assignment for pending skills unlock after approval.
          </span>
        </div>
      )}

      {!initialLoaded && loading ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
            <SkeletonCard lines={1} />
          </div>
          <SkeletonTable rows={4} columns={5} />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Total Learners
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {learners.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Active Learners
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-700">
                  {activeLearners.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  My Courses
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                  {courses.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Approved Qualifications
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-teal-700">
                  {approvedQualifications.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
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
                      ? 'bg-emerald-600 text-white shadow-sm'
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
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search learner name or email..."
                    className="lms-input pl-9"
                  />
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={showInactive}
                    onChange={(e) => setShowInactive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Show inactive</span>
                </label>
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                {filteredLearners.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    No learners match the current filter.
                  </div>
                ) : (
                  <div className="max-h-[540px] overflow-auto">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="sticky top-0 z-10 bg-slate-50 text-xs uppercase tracking-wide text-slate-500 shadow-[0_1px_0_0_#e2e8f0]">
                        <tr>
                          <th className="px-5 py-3 font-semibold">Name</th>
                          <th className="px-5 py-3 font-semibold">Email</th>
                          <th className="px-5 py-3 font-semibold">Target Role</th>
                          <th className="px-5 py-3 font-semibold">Status</th>
                          <th className="px-5 py-3 font-semibold">Gaps</th>
                          <th className="px-5 py-3 font-semibold">Progress</th>
                          <th className="px-5 py-3 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredLearners.map((item) => (
                          <tr key={item.learner_id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3.5 font-semibold text-slate-900">
                              {item.name}
                            </td>
                            <td className="px-5 py-3.5 text-slate-600">
                              {item.email ?? '—'}
                            </td>
                            <td className="px-5 py-3.5 text-slate-700">
                              {item.target_role ?? 'Unassigned'}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`lms-badge ${
                                  item.is_active
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                              >
                                {item.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 font-semibold tabular-nums text-slate-800">
                              {item.gaps_count}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2.5">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200/80">
                                  <div
                                    className={`h-full rounded-full ${
                                      item.progress_pct >= 100
                                        ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
                                        : 'bg-gradient-to-r from-indigo-600 to-sky-500'
                                    }`}
                                    style={{
                                      width: `${Math.max(0, Math.min(100, item.progress_pct))}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-xs font-semibold tabular-nums text-slate-700">
                                  {item.progress_pct}%
                                </span>
                              </div>
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => void handleOpenLearnerDrawer(item)}
                                className="lms-btn border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs text-indigo-700 hover:bg-indigo-100"
                              >
                                View Progress
                              </button>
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

          {activeTab === 'qualifications' && (
            <section className="lms-card space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Assigned Qualifications
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  You may author and assign courses only for approved skills up to your qualified proficiency level.
                </p>
              </div>
              {qualifications.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                  No qualifications assigned. Contact Admin.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {qualifications.map((q) => (
                    <div
                      key={q.skill_id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 transition-shadow hover:shadow-card-hover"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">
                          {q.skill_name}
                        </p>
                        <span
                          className={`lms-badge capitalize ${APPROVAL_STYLES[q.status]}`}
                        >
                          {q.status}
                        </span>
                      </div>
                      <span
                        className={`mt-2.5 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${QUAL_LEVEL_STYLES[q.proficiency]}`}
                      >
                        {q.proficiency}
                      </span>
                      <p className="mt-2.5 text-xs tabular-nums text-slate-500">
                        {q.years_experience} yr{q.years_experience === 1 ? '' : 's'} experience
                      </p>
                      {q.status === 'pending' && (
                        <p className="mt-2 text-xs font-medium text-amber-800">
                          Waiting for Admin approval
                        </p>
                      )}
                      {q.status === 'rejected' && (
                        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
                          Review note: {q.review_note ?? 'Rejected'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'courses' && (
            <section className="space-y-4">
              <div className="lms-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative w-full max-w-xs sm:w-64">
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={courseSearch}
                      onChange={(e) => setCourseSearch(e.target.value)}
                      placeholder="Search courses..."
                      className="lms-input pl-9 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(
                      [
                        { value: 'all', label: 'All' },
                        { value: 'pending', label: 'Pending' },
                        { value: 'approved', label: 'Approved' },
                        { value: 'rejected', label: 'Rejected' },
                      ] as { value: CourseStatusFilter; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCourseStatusFilter(opt.value)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          courseStatusFilter === opt.value
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={approvedQualifications.length === 0}
                  onClick={openNewCourseModal}
                  className="lms-btn-primary py-2 text-xs"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>New Course</span>
                </button>
              </div>

              {approvedQualifications.length === 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                  No approved qualifications yet. Contact Admin.
                </div>
              )}

              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
                {filteredCourses.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    {courses.length === 0
                      ? 'You have not submitted any courses yet.'
                      : 'No courses match the current filters.'}
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredCourses.map((course) => {
                      const canEdit = course.approval_status !== 'approved';
                      return (
                        <div
                          key={course.course_id}
                          className="flex flex-wrap items-start justify-between gap-4 p-5 transition-colors hover:bg-slate-50/60"
                        >
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`lms-badge capitalize ${APPROVAL_STYLES[course.approval_status]}`}
                              >
                                {course.approval_status}
                              </span>
                              <span className="lms-badge border-slate-200 bg-slate-100 text-slate-700">
                                {course.is_visible ? 'Visible' : 'Hidden'}
                              </span>
                              <span className="lms-badge border-slate-200 bg-white text-slate-600">
                                {course.level}
                              </span>
                              <span className="inline-flex items-center gap-1 text-xs tabular-nums text-slate-500">
                                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                {course.duration_hours}h
                              </span>
                              <span className="text-xs text-slate-500">
                                {course.skill_name} · {course.course_type}
                              </span>
                              <span className="text-xs text-slate-400">
                                {formatDate(course.created_at)}
                              </span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-900">
                              {course.title}
                            </h3>
                            {course.description && (
                              <p className="text-xs text-slate-600">
                                {course.description}
                              </p>
                            )}
                            {course.approval_status === 'rejected' &&
                              course.review_note && (
                                <p className="inline-block rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-800">
                                  Review note: {course.review_note}
                                </p>
                              )}
                          </div>

                          <button
                            type="button"
                            disabled={!canEdit}
                            title={
                              canEdit
                                ? 'Edit course'
                                : 'Approved courses cannot be edited'
                            }
                            onClick={() => openEditCourseModal(course)}
                            className="lms-btn-secondary py-1.5 text-xs"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'assign' && (
            <section className="lms-card space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Assign Course to Learner
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Only approved and visible courses matching your approved qualifications can be assigned.
                </p>
              </div>

              {assignableCourses.length === 0 || activeLearners.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-600">
                  {assignableCourses.length === 0
                    ? 'No approved, visible courses match your qualifications right now.'
                    : 'No active learners available to assign.'}
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleAssignSubmit}
                    className="space-y-4 lg:col-span-7"
                  >
                    <div>
                      <label htmlFor="assign-course-select" className="lms-label">
                        Course
                      </label>
                      <select
                        id="assign-course-select"
                        value={selectedCourseId}
                        onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                        className="lms-input mt-1"
                      >
                        {assignableCourses.map((c) => (
                          <option key={c.course_id} value={c.course_id}>
                            {c.title} — {c.skill_name} — {c.level}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="assign-learner-select" className="lms-label">
                        Learner
                      </label>
                      <select
                        id="assign-learner-select"
                        value={selectedLearnerId}
                        onChange={(e) => setSelectedLearnerId(Number(e.target.value))}
                        className="lms-input mt-1"
                      >
                        {learners.map((l) => (
                          <option
                            key={l.learner_id}
                            value={l.learner_id}
                            disabled={!l.is_active}
                          >
                            {l.name} — {l.email ?? 'no email'} —{' '}
                            {l.target_role ?? 'No role'}
                            {!l.is_active ? ' (Inactive)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      disabled={assigning || !selectedCourseId || !selectedLearnerId}
                      className="lms-btn-primary"
                    >
                      {assigning ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <UserPlus className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{assigning ? 'Assigning...' : 'Assign'}</span>
                    </button>
                  </form>

                  <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 lg:col-span-5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Assignment Preview
                    </p>
                    <div className="mt-3 space-y-3 text-sm">
                      <div>
                        <p className="text-xs text-slate-500">Selected Course</p>
                        <p className="font-semibold text-slate-900">
                          {selectedAssignCourse?.title ?? '—'}
                        </p>
                        {selectedAssignCourse && (
                          <p className="text-xs text-slate-600">
                            {selectedAssignCourse.skill_name} ·{' '}
                            {selectedAssignCourse.level} ·{' '}
                            {selectedAssignCourse.duration_hours}h
                          </p>
                        )}
                      </div>
                      <div className="border-t border-slate-200/70 pt-3">
                        <p className="text-xs text-slate-500">Selected Learner</p>
                        <p className="font-semibold text-slate-900">
                          {selectedAssignLearner?.name ?? '—'}
                        </p>
                        {selectedAssignLearner && (
                          <p className="text-xs text-slate-600">
                            {selectedAssignLearner.email ?? '—'} ·{' '}
                            {selectedAssignLearner.target_role ?? 'No role'}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}
        </>
      )}

      <SlideOver
        open={drawerLearner !== null}
        title={drawerLearner ? `${drawerLearner.name} — Progress Report` : 'Progress Report'}
        subtitle={
          drawerLearner
            ? `${drawerLearner.email ?? 'No email'} · Target Role: ${drawerLearner.target_role ?? 'Unassigned'}`
            : undefined
        }
        onClose={handleCloseDrawer}
        footer={
          drawerReport ? (
            <button
              type="button"
              disabled={
                !drawerReport.learner.target_role_id ||
                pdfDownloadingId === drawerReport.learner.learner_id
              }
              title={
                !drawerReport.learner.target_role_id
                  ? 'Learner has no target role'
                  : 'Download formatted PDF report'
              }
              onClick={() =>
                void handleDownloadPdf(drawerReport.learner.learner_id)
              }
              className="lms-btn-primary text-xs"
            >
              {pdfDownloadingId === drawerReport.learner.learner_id ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {pdfDownloadingId === drawerReport.learner.learner_id
                  ? 'Generating PDF...'
                  : 'Download PDF Report'}
              </span>
            </button>
          ) : null
        }
      >
        {reportLoading ? (
          <SkeletonTable rows={4} columns={3} />
        ) : reportError ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
            {reportError}
          </div>
        ) : drawerReport ? (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Target Role
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {drawerReport.learner.target_role ?? 'Unassigned'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Open Gaps / Verified
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">
                  <span className="text-rose-700">{drawerReport.gaps.length} gaps</span>
                  <span className="mx-1.5 text-slate-300">|</span>
                  <span className="text-emerald-700">{verifiedDrawerSkills} verified</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:col-span-2">
                <ProgressBar
                  percent={drawerReport.progress_percent}
                  label="Overall Progress"
                />
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current Skills ({drawerReport.current_skills.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {drawerReport.current_skills.length === 0 ? (
                  <span className="text-xs text-slate-500">None</span>
                ) : (
                  drawerReport.current_skills.map((s) => (
                    <SkillTag
                      key={s.skill_id}
                      name={s.skill_name}
                      proficiency={s.proficiency}
                      verified={s.verified}
                      variant="current"
                    />
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Open Gaps ({drawerReport.gaps.length})
              </h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {drawerReport.gaps.length === 0 ? (
                  <span className="text-xs font-medium text-emerald-700">
                    No open gaps
                  </span>
                ) : (
                  drawerReport.gaps.map((g) => (
                    <SkillTag
                      key={g.skill_id}
                      name={g.skill_name}
                      proficiency={g.required_proficiency}
                      variant={g.current_proficiency ? 'warning' : 'gap'}
                    />
                  ))
                )}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Enrollments ({drawerReport.enrollments.length})
              </h3>
              {drawerReport.enrollments.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">
                  No enrollments recorded yet.
                </p>
              ) : (
                <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5 font-semibold">Course</th>
                        <th className="px-4 py-2.5 font-semibold">Status</th>
                        <th className="px-4 py-2.5 font-semibold">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {drawerReport.enrollments.map((en) => (
                        <tr key={en.enrollment_id}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {en.title ?? `Course #${en.course_id}`}
                          </td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`lms-badge ${
                                en.status === 'Completed'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : en.status === 'In Progress'
                                    ? 'border-amber-200 bg-amber-50 text-amber-800'
                                    : 'border-slate-200 bg-slate-100 text-slate-700'
                              }`}
                            >
                              {en.status}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-700">
                            {en.assessment_score !== null &&
                            en.assessment_score !== undefined
                              ? `${en.assessment_score}%`
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500">No report data loaded.</p>
        )}
      </SlideOver>

      <Modal
        open={showCourseModal}
        title={
          editingCourse
            ? `Edit Course #${editingCourse.course_id}`
            : 'Submit New Course'
        }
        subtitle="New courses start pending and hidden until approved by Admin."
        onClose={closeCourseModal}
        footer={
          <>
            <button
              type="button"
              onClick={closeCourseModal}
              className="lms-btn-secondary py-1.5 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="trainer-course-form"
              disabled={savingCourse}
              className="lms-btn-primary py-1.5 text-xs"
            >
              {savingCourse && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {savingCourse
                  ? 'Saving...'
                  : editingCourse
                    ? 'Save Changes'
                    : 'Submit Course'}
              </span>
            </button>
          </>
        }
      >
        <form id="trainer-course-form" onSubmit={handleCourseSubmit} className="space-y-4">
          {courseFormError && (
            <div
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
              role="alert"
            >
              {courseFormError}
            </div>
          )}

          {editingCourse?.approval_status === 'rejected' && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Saving resubmits as <b>pending</b> and clears the previous review note.
            </p>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="course-title" className="lms-label">
                Title
              </label>
              <input
                id="course-title"
                type="text"
                required
                maxLength={200}
                value={courseForm.title}
                onChange={(e) =>
                  setCourseForm((prev) => ({ ...prev, title: e.target.value }))
                }
                className="lms-input mt-1"
              />
            </div>

            <div>
              <label htmlFor="course-skill" className="lms-label">
                Qualified Skill (Approved only)
              </label>
              <select
                id="course-skill"
                value={courseForm.skill_id}
                onChange={(e) =>
                  setCourseForm((prev) => ({
                    ...prev,
                    skill_id: Number(e.target.value),
                  }))
                }
                className="lms-input mt-1"
              >
                {approvedQualifications.map((q) => (
                  <option key={q.skill_id} value={q.skill_id}>
                    {q.skill_name} (max: {q.proficiency})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="course-level" className="lms-label">
                Level
              </label>
              <select
                id="course-level"
                value={courseForm.level}
                onChange={(e) =>
                  setCourseForm((prev) => ({
                    ...prev,
                    level: e.target.value as Proficiency,
                  }))
                }
                className="lms-input mt-1"
              >
                {LEVEL_OPTIONS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
              {levelExceedsQualification && selectedQualification && (
                <p className="mt-1 text-xs text-rose-700">
                  Exceeds your qualification ({selectedQualification.proficiency}). Backend will reject this level.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="course-duration" className="lms-label">
                Duration (hours, 1–200)
              </label>
              <input
                id="course-duration"
                type="number"
                min={1}
                max={200}
                required
                value={courseForm.duration_hours}
                onChange={(e) =>
                  setCourseForm((prev) => ({
                    ...prev,
                    duration_hours: e.target.value,
                  }))
                }
                className="lms-input mt-1 tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="course-type" className="lms-label">
                  Type
                </label>
                <select
                  id="course-type"
                  value={courseForm.course_type}
                  onChange={(e) =>
                    setCourseForm((prev) => ({
                      ...prev,
                      course_type: e.target.value as CourseType,
                    }))
                  }
                  className="lms-input mt-1"
                >
                  <option value="core">core</option>
                  <option value="elective">elective</option>
                </select>
              </div>
              <div>
                <label htmlFor="course-pass" className="lms-label">
                  Pass % (0–100)
                </label>
                <input
                  id="course-pass"
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={courseForm.pass_threshold}
                  onChange={(e) =>
                    setCourseForm((prev) => ({
                      ...prev,
                      pass_threshold: e.target.value,
                    }))
                  }
                  className="lms-input mt-1 tabular-nums"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="course-desc" className="lms-label">
                Description (optional)
              </label>
              <textarea
                id="course-desc"
                rows={3}
                value={courseForm.description}
                onChange={(e) =>
                  setCourseForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                className="lms-input mt-1"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
