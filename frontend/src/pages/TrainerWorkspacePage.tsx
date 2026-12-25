import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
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
import { SkillTag } from '../components/SkillTag';
import { ProgressBar } from '../components/ProgressBar';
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
  Advanced: 'border-purple-200 bg-purple-50 text-purple-700',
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

export function TrainerWorkspacePage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('learners');

  const [learners, setLearners] = useState<TrainerLearner[]>([]);
  const [specialization, setSpecialization] = useState<string | null>(null);
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [qualifications, setQualifications] = useState<TrainerQualification[]>([]);
  const [courses, setCourses] = useState<TrainerCourse[]>([]);
  const [assignableCourses, setAssignableCourses] = useState<AssignableCourse[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Learner Progress tab state
  const [searchText, setSearchText] = useState('');
  const [showInactive, setShowInactive] = useState(false);
  const [expandedLearnerId, setExpandedLearnerId] = useState<number | null>(null);
  const [expandedReport, setExpandedReport] = useState<LearnerReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [pdfDownloadingId, setPdfDownloadingId] = useState<number | null>(null);

  // My Courses form state
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [editingCourse, setEditingCourse] = useState<TrainerCourse | null>(null);
  const [courseForm, setCourseForm] = useState<CourseFormState>(EMPTY_FORM);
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
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [loadLearners, loadQualifications, loadCourses, loadAssignable]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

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

  const activeLearners = useMemo(
    () => learners.filter((l) => l.is_active),
    [learners]
  );

  const approvedQualifications = useMemo(
    () => qualifications.filter((q) => q.status === 'approved'),
    [qualifications]
  );

  const pendingQualificationsCount = useMemo(
    () => qualifications.filter((q) => q.status === 'pending').length,
    [qualifications]
  );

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

  const handleToggleLearnerReport = async (learnerId: number) => {
    if (expandedLearnerId === learnerId) {
      setExpandedLearnerId(null);
      setExpandedReport(null);
      return;
    }
    setExpandedLearnerId(learnerId);
    setExpandedReport(null);
    setReportLoading(true);
    setError(null);
    try {
      const rep = await fetchReport(learnerId);
      setExpandedReport(rep);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setReportLoading(false);
    }
  };

  const handleDownloadPdf = async (learnerId: number) => {
    setPdfDownloadingId(learnerId);
    setError(null);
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
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setPdfDownloadingId(null);
    }
  };

  const openNewCourseForm = () => {
    setEditingCourse(null);
    setCourseForm({
      ...EMPTY_FORM,
      skill_id: approvedQualifications[0]?.skill_id ?? 0,
    });
    setShowCourseForm(true);
    setError(null);
    setNotice(null);
  };

  const openEditCourseForm = (course: TrainerCourse) => {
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
    setShowCourseForm(true);
    setError(null);
    setNotice(null);
  };

  const handleCourseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const duration = Number(courseForm.duration_hours);
    const threshold = Number(courseForm.pass_threshold);
    if (!Number.isInteger(duration) || duration < 1 || duration > 200) {
      setError('Duration hours must be an integer between 1 and 200.');
      return;
    }
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100) {
      setError('Pass threshold must be an integer between 0 and 100.');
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
        setNotice(
          editingCourse.approval_status === 'rejected'
            ? `Resubmitted "${payload.title}" for Admin approval (status reset to pending).`
            : `Updated "${payload.title}".`
        );
      } else {
        await createTrainerCourseApi(payload);
        setNotice(
          `Submitted "${payload.title}" for Admin approval (status: pending, hidden).`
        );
      }
      setShowCourseForm(false);
      setEditingCourse(null);
      await loadCourses();
    } catch (err) {
      setError(extractApiErrorMessage(err));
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
      setNotice(
        result.created
          ? `Assigned course #${result.course_id} to learner #${selectedLearnerId} (${result.status}).`
          : `Already enrolled — learner #${selectedLearnerId} already has course #${result.course_id} (${result.status}).`
      );
      await loadLearners();
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setAssigning(false);
    }
  };

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'learners', label: 'Learner Progress' },
    { key: 'qualifications', label: `Qualifications (${qualifications.length})` },
    { key: 'courses', label: `My Courses (${courses.length})` },
    { key: 'assign', label: 'Assign Course' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Trainer Workspace
            </h1>
            {user && (
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                {user.full_name}
              </span>
            )}
            {specialization && (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                {specialization}
              </span>
            )}
            <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              {experienceYears} yr{experienceYears === 1 ? '' : 's'} experience
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Track learner progress, manage your submitted courses, and assign approved training. Qualifications require Admin approval.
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

      {pendingQualificationsCount > 0 && (
        <div
          className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          role="status"
        >
          Your {pendingQualificationsCount} requested qualification
          {pendingQualificationsCount === 1 ? ' is' : 's are'} pending Admin approval. Course authoring and assignment for pending skills unlock after approval.
        </div>
      )}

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

      {activeTab === 'learners' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search learner name or email..."
              className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={showInactive}
                onChange={(e) => setShowInactive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Show inactive</span>
            </label>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            {filteredLearners.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No learners match the current filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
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
                      <tr key={item.learner_id} className="hover:bg-slate-50/60">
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
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              item.is_active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            {item.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-medium tabular-nums text-slate-800">
                          {item.gaps_count}
                        </td>
                        <td className="px-5 py-3.5 font-medium tabular-nums text-indigo-700">
                          {item.progress_pct}%
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleLearnerReport(item.learner_id)
                            }
                            className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            {expandedLearnerId === item.learner_id
                              ? 'Hide Progress'
                              : 'View Progress'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {expandedLearnerId !== null && (
            <div className="rounded-xl border border-indigo-200 bg-white p-6 shadow-sm space-y-5">
              {reportLoading ? (
                <p className="text-sm text-indigo-700">Loading learner report...</p>
              ) : expandedReport ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-slate-900">
                        {expandedReport.learner.name} — Progress Report
                      </h2>
                      <p className="text-xs text-slate-500">
                        Target Role:{' '}
                        <span className="font-medium text-slate-700">
                          {expandedReport.learner.target_role ?? 'Unassigned'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={
                        !expandedReport.learner.target_role_id ||
                        pdfDownloadingId === expandedReport.learner.learner_id
                      }
                      title={
                        !expandedReport.learner.target_role_id
                          ? 'Learner has no target role'
                          : 'Download formatted PDF report'
                      }
                      onClick={() =>
                        void handleDownloadPdf(expandedReport.learner.learner_id)
                      }
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {pdfDownloadingId === expandedReport.learner.learner_id
                        ? 'Generating PDF...'
                        : 'Download PDF Report'}
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">Target Role</p>
                      <p className="mt-1 text-base font-bold text-slate-900">
                        {expandedReport.learner.target_role ?? 'Unassigned'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <p className="text-xs text-slate-500">Open Gaps</p>
                      <p className="mt-1 text-base font-bold text-rose-700 tabular-nums">
                        {expandedReport.gaps.length}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                      <ProgressBar
                        percent={expandedReport.progress_percent}
                        label="Progress"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Current Skills ({expandedReport.current_skills.length})
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {expandedReport.current_skills.length === 0 ? (
                          <span className="text-xs text-slate-500">None</span>
                        ) : (
                          expandedReport.current_skills.map((s) => (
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
                        Open Gaps ({expandedReport.gaps.length})
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {expandedReport.gaps.length === 0 ? (
                          <span className="text-xs text-emerald-700">
                            No open gaps
                          </span>
                        ) : (
                          expandedReport.gaps.map((g) => (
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
                  </div>

                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Enrollments ({expandedReport.enrollments.length})
                    </h3>
                    {expandedReport.enrollments.length === 0 ? (
                      <p className="mt-2 text-xs text-slate-500">
                        No enrollments recorded yet.
                      </p>
                    ) : (
                      <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-slate-50 uppercase text-slate-500">
                            <tr>
                              <th className="px-4 py-2 font-semibold">Course</th>
                              <th className="px-4 py-2 font-semibold">Status</th>
                              <th className="px-4 py-2 font-semibold">Score</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {expandedReport.enrollments.map((en) => (
                              <tr key={en.enrollment_id}>
                                <td className="px-4 py-2 font-medium text-slate-900">
                                  {en.title ?? `Course #${en.course_id}`}
                                </td>
                                <td className="px-4 py-2 text-slate-700">
                                  {en.status}
                                </td>
                                <td className="px-4 py-2 tabular-nums text-slate-700">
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
                </>
              ) : (
                <p className="text-sm text-slate-500">No report data loaded.</p>
              )}
            </div>
          )}
        </section>
      )}

      {activeTab === 'qualifications' && (
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Assigned Qualifications
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            You may author and assign courses only for these skills up to your qualified proficiency level.
          </p>
          {qualifications.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
              No qualifications assigned. Contact Admin.
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {qualifications.map((q) => (
                <div
                  key={q.skill_id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-slate-900">
                      {q.skill_name}
                    </p>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold capitalize ${APPROVAL_STYLES[q.status]}`}
                    >
                      {q.status}
                    </span>
                  </div>
                  <span
                    className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${QUAL_LEVEL_STYLES[q.proficiency]}`}
                  >
                    {q.proficiency}
                  </span>
                  <p className="mt-2 text-xs text-slate-500 tabular-nums">
                    {q.years_experience} yr{q.years_experience === 1 ? '' : 's'} experience
                  </p>
                  {q.status === 'pending' && (
                    <p className="mt-2 text-xs font-medium text-amber-800">
                      Waiting for Admin approval
                    </p>
                  )}
                  {q.status === 'rejected' && (
                    <p className="mt-2 rounded border border-rose-200 bg-rose-50 px-2 py-1 text-xs text-rose-800">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                My Submitted Courses
              </h2>
              <p className="text-xs text-slate-500">
                New courses start pending/hidden until approved by Admin.
              </p>
            </div>
            <button
              type="button"
              disabled={approvedQualifications.length === 0}
              onClick={openNewCourseForm}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              + New Course
            </button>
          </div>

          {approvedQualifications.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              No approved qualifications yet. Contact Admin.
            </div>
          )}

          {showCourseForm && approvedQualifications.length > 0 && (
            <form
              onSubmit={handleCourseSubmit}
              className="space-y-4 rounded-xl border border-indigo-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">
                  {editingCourse
                    ? `Edit Course #${editingCourse.course_id}`
                    : 'Submit New Course'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowCourseForm(false);
                    setEditingCourse(null);
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              {editingCourse?.approval_status === 'rejected' && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Saving this rejected course will clear the review note and resubmit it as <b>pending</b>.
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={courseForm.title}
                    onChange={(e) =>
                      setCourseForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Qualified Skill
                  </label>
                  <select
                    value={courseForm.skill_id}
                    onChange={(e) =>
                      setCourseForm((prev) => ({
                        ...prev,
                        skill_id: Number(e.target.value),
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {approvedQualifications.map((q) => (
                      <option key={q.skill_id} value={q.skill_id}>
                        {q.skill_name} (max: {q.proficiency})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Level
                  </label>
                  <select
                    value={courseForm.level}
                    onChange={(e) =>
                      setCourseForm((prev) => ({
                        ...prev,
                        level: e.target.value as Proficiency,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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
                  <label className="block text-xs font-medium text-slate-700">
                    Duration (hours, 1–200)
                  </label>
                  <input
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Type
                    </label>
                    <select
                      value={courseForm.course_type}
                      onChange={(e) =>
                        setCourseForm((prev) => ({
                          ...prev,
                          course_type: e.target.value as CourseType,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="core">core</option>
                      <option value="elective">elective</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Pass % (0–100)
                    </label>
                    <input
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
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Description (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={courseForm.description}
                    onChange={(e) =>
                      setCourseForm((prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {savingCourse
                    ? 'Saving...'
                    : editingCourse
                      ? 'Save Changes'
                      : 'Submit Course'}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            {courses.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                You have not submitted any courses yet. Click <b>+ New Course</b> to create one.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {courses.map((course) => {
                  const canEdit = course.approval_status !== 'approved';
                  return (
                    <div
                      key={course.course_id}
                      className="flex flex-wrap items-start justify-between gap-4 p-5"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${APPROVAL_STYLES[course.approval_status]}`}
                          >
                            {course.approval_status}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                            {course.is_visible ? 'Visible' : 'Hidden'}
                          </span>
                          <span className="text-xs text-slate-500">
                            {course.skill_name} · {course.level} ·{' '}
                            {course.duration_hours}h · {course.course_type}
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
                            <p className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-800">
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
                        onClick={() => openEditCourseForm(course)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Edit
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
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Assign Course to Learner
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Only approved and visible courses matching your qualifications can be assigned.
          </p>

          {assignableCourses.length === 0 || activeLearners.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
              {assignableCourses.length === 0
                ? 'No approved, visible courses match your qualifications right now.'
                : 'No active learners available to assign.'}
            </div>
          ) : (
            <form
              onSubmit={handleAssignSubmit}
              className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Course
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {assignableCourses.map((c) => (
                    <option key={c.course_id} value={c.course_id}>
                      {c.title} — {c.skill_name} — {c.level}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700">
                  Learner
                </label>
                <select
                  value={selectedLearnerId}
                  onChange={(e) => setSelectedLearnerId(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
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

              <div>
                <button
                  type="submit"
                  disabled={assigning || !selectedCourseId || !selectedLearnerId}
                  className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {assigning ? 'Assigning...' : 'Assign'}
                </button>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
