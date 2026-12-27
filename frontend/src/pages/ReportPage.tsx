import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Download,
  Loader2,
  RefreshCw,
  Route,
  Target,
} from 'lucide-react';
import {
  downloadReportPdfApi,
  extractApiErrorMessage,
  getCourseQuizApi,
  getRoadmapApi,
  submitCourseQuizApi,
} from '../api/client';
import { useLearner } from '../context/LearnerContext';
import { useToast } from '../components/Toast';
import { SlideOver } from '../components/Modal';
import { SkillTag } from '../components/SkillTag';
import { Skeleton, SkeletonCard, SkeletonTable } from '../components/Skeleton';
import type {
  Enrollment,
  EnrollmentStatus,
  QuizResponse,
  QuizSubmitResult,
  RoadmapStep,
} from '../types';

const STATUS_OPTIONS: EnrollmentStatus[] = [
  'Not Started',
  'In Progress',
  'Completed',
];

const STATUS_BADGE: Record<EnrollmentStatus, string> = {
  'Not Started': 'border-slate-200 bg-slate-100 text-slate-700',
  'In Progress': 'border-amber-200 bg-amber-50 text-amber-800',
  Completed: 'border-emerald-200 bg-emerald-50 text-emerald-800',
};

interface DraftRow {
  status: EnrollmentStatus;
  score: string;
}

function ProgressRing({ percent }: { percent: number }) {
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

export function ReportPage() {
  const toast = useToast();
  const {
    report,
    targetRole,
    loading,
    error,
    clearError,
    updateEnrollment,
    refreshReport,
  } = useLearner();

  const [drafts, setDrafts] = useState<Record<number, DraftRow>>({});
  const [savingCourseId, setSavingCourseId] = useState<number | null>(null);
  const [roadmapPreview, setRoadmapPreview] = useState<RoadmapStep[]>([]);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  // Quiz slide-over state
  const [loadingQuizCourseId, setLoadingQuizCourseId] = useState<number | null>(null);
  const [quizOpen, setQuizOpen] = useState<boolean>(false);
  const [quizCourseId, setQuizCourseId] = useState<number | null>(null);
  const [quizData, setQuizData] = useState<QuizResponse | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitting, setQuizSubmitting] = useState<boolean>(false);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizResult, setQuizResult] = useState<QuizSubmitResult | null>(null);

  const activeLearnerId = report?.learner.learner_id ?? null;

  const hasTargetRole =
    report !== null &&
    report.learner.target_role_id !== null &&
    Boolean(report.learner.target_role);

  const handleDownloadPdf = async () => {
    if (!report || !hasTargetRole) return;
    setPdfError(null);
    setDownloadingPdf(true);
    try {
      const blob = await downloadReportPdfApi(report.learner.learner_id);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `smartlms_report_${report.learner.learner_id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Downloaded smartlms_report_${report.learner.learner_id}.pdf.`);
    } catch (err) {
      const message = extractApiErrorMessage(err);
      setPdfError(message);
      toast.error(`PDF download failed: ${message}`);
    } finally {
      setDownloadingPdf(false);
    }
  };

  useEffect(() => {
    const learnerId = report?.learner.learner_id;
    const roleId = report?.learner.target_role_id;
    if (!learnerId || roleId === null || roleId === undefined) {
      setRoadmapPreview([]);
      return;
    }
    let active = true;
    getRoadmapApi(learnerId)
      .then((res) => {
        if (active) setRoadmapPreview(res.steps.slice(0, 3));
      })
      .catch(() => {
        if (active) setRoadmapPreview([]);
      });
    return () => {
      active = false;
    };
  }, [report?.learner.learner_id, report?.learner.target_role_id, report?.generated_at]);

  useEffect(() => {
    if (!report) return;
    setDrafts((prev) => {
      const next: Record<number, DraftRow> = {};
      for (const e of report.enrollments ?? []) {
        next[e.course_id] = prev[e.course_id] ?? {
          status: e.status,
          score:
            typeof e.assessment_score === 'number'
              ? String(e.assessment_score)
              : '',
        };
      }
      return next;
    });
  }, [report]);

  const getDraft = (enrollment: Enrollment): DraftRow =>
    drafts[enrollment.course_id] ?? {
      status: enrollment.status,
      score:
        typeof enrollment.assessment_score === 'number'
          ? String(enrollment.assessment_score)
          : '',
    };

  const handleFieldChange = (
    courseId: number,
    patch: Partial<DraftRow>,
    fallback: DraftRow
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [courseId]: { ...(prev[courseId] ?? fallback), ...patch },
    }));
  };

  const handleSaveEnrollment = async (enrollment: Enrollment) => {
    clearError();
    const draft = getDraft(enrollment);
    const trimmedScore = draft.score.trim();
    let parsedScore: number | null = null;
    if (trimmedScore.length > 0) {
      const numeric = Number(trimmedScore);
      if (Number.isNaN(numeric) || numeric < 0 || numeric > 100) {
        return;
      }
      parsedScore = numeric;
    }

    setSavingCourseId(enrollment.course_id);
    try {
      await updateEnrollment(enrollment.course_id, {
        status: draft.status,
        assessment_score: parsedScore,
      });
      if (draft.status === 'Completed' && parsedScore !== null && parsedScore >= 60) {
        toast.success(
          `Completed "${enrollment.title ?? `Course #${enrollment.course_id}`}" (${parsedScore}%). Skill verified!`
        );
      } else {
        toast.success(
          `Updated enrollment for "${enrollment.title ?? `Course #${enrollment.course_id}`}".`
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Failed to update enrollment.'
      );
    } finally {
      setSavingCourseId(null);
    }
  };

  const resetQuizState = () => {
    setQuizOpen(false);
    setQuizCourseId(null);
    setQuizData(null);
    setQuizAnswers({});
    setQuizError(null);
    setQuizResult(null);
    setQuizSubmitting(false);
  };

  const handleOpenQuiz = async (enrollment: Enrollment) => {
    if (activeLearnerId === null) return;
    setLoadingQuizCourseId(enrollment.course_id);
    setQuizError(null);
    try {
      const data = await getCourseQuizApi(activeLearnerId, enrollment.course_id);
      if (!data.available) {
        toast.error(
          data.message ??
            'Quiz not available for this course yet. Use manual assessment entry.'
        );
        return;
      }
      setQuizCourseId(enrollment.course_id);
      setQuizData(data);
      setQuizAnswers({});
      setQuizResult(null);
      setQuizOpen(true);
    } catch (err) {
      toast.error(extractApiErrorMessage(err));
    } finally {
      setLoadingQuizCourseId(null);
    }
  };

  const quizQuestions = quizData?.questions ?? [];
  const allQuestionsAnswered =
    quizQuestions.length > 0 &&
    quizQuestions.every((q) => typeof quizAnswers[q.question_id] === 'number');

  const handleSubmitQuiz = async () => {
    if (
      activeLearnerId === null ||
      quizCourseId === null ||
      !allQuestionsAnswered ||
      quizSubmitting
    ) {
      return;
    }
    const orderedAnswers = quizQuestions.map((q) => quizAnswers[q.question_id]);
    setQuizError(null);
    setQuizSubmitting(true);
    try {
      const result = await submitCourseQuizApi(
        activeLearnerId,
        quizCourseId,
        orderedAnswers
      );
      setQuizResult(result);
      if (result.enrollment) {
        setDrafts((prev) => ({
          ...prev,
          [quizCourseId]: {
            status: result.enrollment?.status as EnrollmentStatus,
            score: String(result.enrollment?.assessment_score ?? ''),
          },
        }));
      }
      await refreshReport();
      if (result.passed) {
        toast.success(`Quiz passed — score ${result.score}/${result.max_score}.`);
      } else {
        toast.success(
          `Quiz submitted — score ${result.score}/${result.max_score} (not passed).`
        );
      }
    } catch (err) {
      const msg = extractApiErrorMessage(err);
      setQuizError(msg);
      toast.error(msg);
    } finally {
      setQuizSubmitting(false);
    }
  };

  if (loading && !report) {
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
        <SkeletonTable rows={3} columns={5} />
      </div>
    );
  }

  const safeProgress =
    typeof report?.progress_percent === 'number' ? report.progress_percent : 0;
  const safeCurrentSkills = report?.current_skills ?? [];
  const safeGaps = report?.gaps ?? [];
  const safeEnrollments = report?.enrollments ?? [];
  const safeGapRecs = report?.recommendations?.gap_recommendations ?? [];

  const roleSkillIds = new Set<number>(
    (targetRole?.required_skills ?? []).map((s) => s.skill_id)
  );
  const roleSkillNames = new Set<string>(
    (targetRole?.required_skills ?? []).map((s) => s.skill_name.toLowerCase())
  );
  const gapCourseIds = new Set<number>(
    safeGapRecs.flatMap((g) => g.courses.map((c) => c.course_id))
  );

  const roleEnrollments = safeEnrollments.filter(
    (e) =>
      gapCourseIds.has(e.course_id) ||
      (e.skill_name !== undefined &&
        roleSkillNames.has(e.skill_name.toLowerCase()))
  );
  const roleEnrollmentIds = new Set<number>(
    roleEnrollments.map((e) => e.course_id)
  );
  const additionalEnrollments = safeEnrollments.filter(
    (e) => !roleEnrollmentIds.has(e.course_id)
  );

  const renderEnrollmentTable = (rows: Enrollment[], emptyText: string) => {
    if (rows.length === 0) {
      return (
        <div className="p-6 text-center text-sm text-slate-500">{emptyText}</div>
      );
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold sm:px-6">Course</th>
              <th className="px-5 py-3 font-semibold sm:px-6">Skill</th>
              <th className="px-5 py-3 font-semibold sm:px-6">Status</th>
              <th className="px-5 py-3 font-semibold sm:px-6">Score (0–100)</th>
              <th className="px-5 py-3 font-semibold sm:px-6">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((enrollment) => {
              const draft = getDraft(enrollment);
              const numericScore =
                draft.score.trim().length > 0 ? Number(draft.score) : NaN;
              const scoreInvalid =
                draft.score.trim().length > 0 &&
                (Number.isNaN(numericScore) ||
                  numericScore < 0 ||
                  numericScore > 100);
              const isSaving = savingCourseId === enrollment.course_id;
              return (
                <tr
                  key={enrollment.enrollment_id}
                  className="hover:bg-slate-50/70"
                >
                  <td className="px-5 py-3.5 sm:px-6">
                    <p className="font-semibold text-slate-900">
                      {enrollment.title ?? `Course #${enrollment.course_id}`}
                    </p>
                    <p className="text-xs tabular-nums text-slate-500">
                      Pass threshold: 60%
                    </p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700 sm:px-6">
                    {enrollment.skill_name ?? '—'}
                  </td>
                  <td className="px-5 py-3.5 sm:px-6">
                    <select
                      aria-label={`Status for ${enrollment.title ?? enrollment.course_id}`}
                      value={draft.status}
                      onChange={(e) =>
                        handleFieldChange(
                          enrollment.course_id,
                          { status: e.target.value as EnrollmentStatus },
                          draft
                        )
                      }
                      className="lms-input w-auto min-w-[132px] py-1.5 text-xs font-medium"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-5 py-3.5 sm:px-6">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step={1}
                      aria-label={`Assessment score for ${enrollment.title ?? enrollment.course_id}`}
                      value={draft.score}
                      placeholder="e.g. 85"
                      onChange={(e) =>
                        handleFieldChange(
                          enrollment.course_id,
                          { score: e.target.value },
                          draft
                        )
                      }
                      className={`lms-input w-24 py-1.5 text-xs tabular-nums ${
                        scoreInvalid
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                          : ''
                      }`}
                    />
                    {scoreInvalid && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        0–100 only
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3.5 sm:px-6">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={loading || isSaving || scoreInvalid}
                        onClick={() => void handleSaveEnrollment(enrollment)}
                        className="lms-btn-primary py-1.5 text-xs"
                      >
                        {isSaving && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        )}
                        <span>{isSaving ? 'Saving...' : 'Update'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          activeLearnerId === null ||
                          loadingQuizCourseId === enrollment.course_id
                        }
                        title={
                          activeLearnerId === null
                            ? 'No active learner loaded'
                            : 'Take assessment quiz'
                        }
                        onClick={() => void handleOpenQuiz(enrollment)}
                        className="lms-btn-secondary py-1.5 text-xs"
                      >
                        {loadingQuizCourseId === enrollment.course_id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Take Quiz</span>
                      </button>
                    </div>
                    {enrollment.status === 'Completed' && (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        Course completed &mdash; retake records a new attempt without lowering your score.
                      </p>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Skill Gap Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {report
              ? `Generated for ${report.learner.name} · ${new Date(report.generated_at).toLocaleString()}`
              : 'Track your skills, gaps, course assessments, and readiness.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!hasTargetRole || downloadingPdf}
            title={
              !hasTargetRole
                ? 'Select a target role first'
                : 'Download formatted PDF report'
            }
            onClick={() => void handleDownloadPdf()}
            className="lms-btn-primary"
          >
            {downloadingPdf ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}
            </span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshReport()}
            className="lms-btn-secondary"
          >
            <RefreshCw
              className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {!hasTargetRole && report && (
        <p className="-mt-3 text-xs text-slate-500">
          Select a target role first to enable PDF download.
        </p>
      )}

      {pdfError && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          role="alert"
        >
          <span>Failed to download PDF report: {pdfError}</span>
          <button
            type="button"
            onClick={() => setPdfError(null)}
            className="text-xs font-semibold text-rose-700 underline hover:text-rose-900"
          >
            Dismiss
          </button>
        </div>
      )}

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

      {!report ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Compass className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            No report available without an active learner.
          </p>
          <Link to="/" className="lms-btn-primary mt-4">
            <span>Go to Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : report.learner.target_role_id === null ||
        !report.learner.target_role ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">
            No target role selected. Choose one on Profile to see gaps and progress.
          </p>
          <Link to="/" className="lms-btn-primary mt-5">
            <span>Go to Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="lms-card flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Overall Progress
                </p>
                <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                  {Math.round(safeProgress)}%
                </p>
                <p className="text-[11px] text-slate-500">
                  {report.learner.target_role}
                </p>
              </div>
              <ProgressRing percent={safeProgress} />
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Gap Progress
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-700">
                  {safeGaps.length} open
                </p>
                <p className="text-[11px] font-medium text-slate-500 tabular-nums">
                  {Math.round(safeProgress)}% closed
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Target className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Current Skills
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-700">
                  {safeCurrentSkills.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>

            <div className="lms-card flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Enrollments
                </p>
                <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
                  {safeEnrollments.length}
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <section className="lms-card">
                <h2 className="text-base font-semibold text-slate-900">
                  Current Skills ({safeCurrentSkills.length})
                </h2>
                {safeCurrentSkills.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">
                    No skills added yet.
                  </p>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {safeCurrentSkills.map((skill) => (
                      <SkillTag
                        key={skill.skill_id}
                        name={skill.skill_name}
                        proficiency={skill.proficiency}
                        verified={skill.verified}
                        variant={
                          roleSkillIds.has(skill.skill_id) ? 'current' : 'neutral'
                        }
                      />
                    ))}
                  </div>
                )}
              </section>

              <section className="lms-card">
                <h2 className="text-base font-semibold text-slate-900">
                  Open Gaps ({safeGaps.length})
                </h2>
                {safeGaps.length === 0 ? (
                  <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>No open gaps for {report.learner.target_role}.</span>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {safeGaps.map((gap) => (
                      <div
                        key={gap.skill_id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5"
                      >
                        <span className="text-sm font-semibold text-slate-900">
                          {gap.skill_name}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="lms-badge border-slate-200 bg-white text-slate-600">
                            {gap.current_proficiency ?? 'None'}
                          </span>
                          <span className="text-xs text-slate-400">&rarr;</span>
                          <span
                            className={`lms-badge ${
                              gap.current_proficiency
                                ? 'border-amber-200 bg-amber-50 text-amber-800'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                            }`}
                          >
                            {gap.required_proficiency}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="space-y-6 lg:col-span-7">
              {roadmapPreview.length > 0 && (
                <section className="lms-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Route className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                      <h2 className="text-base font-semibold text-slate-900">
                        Roadmap Preview
                      </h2>
                    </div>
                    <Link
                      to="/roadmap"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      <span>View full roadmap</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <ol className="mt-3 space-y-2">
                    {roadmapPreview.map((step) => (
                      <li
                        key={step.course_id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold tabular-nums text-indigo-700">
                            {step.step}
                          </span>
                          <span className="font-medium text-slate-900">
                            {step.title}
                          </span>
                        </div>
                        <span className={`lms-badge ${STATUS_BADGE[step.status]}`}>
                          {step.status}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              <section className="lms-card">
                <h2 className="text-base font-semibold text-slate-900">
                  Recommended Gap Courses Summary
                </h2>
                {safeGapRecs.length === 0 ? (
                  <p className="mt-3 text-sm text-slate-500">
                    No outstanding gap course recommendations.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {safeGapRecs.map((group) => (
                      <div
                        key={group.skill_id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5"
                      >
                        <p className="text-sm font-semibold text-slate-900">
                          {group.skill_name}
                        </p>
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {group.courses.map((course) => (
                            <li
                              key={course.course_id}
                              className="flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{course.title}</span>
                              <span className="shrink-0 tabular-nums text-slate-400">
                                {course.level} · {course.duration_hours}h
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Gap &amp; Role Course Enrollments ({roleEnrollments.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Mark a course Completed with score &ge; 60% to verify the skill automatically.
                </p>
              </div>
              <Link
                to="/recommendations"
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                + Enroll in more courses
              </Link>
            </div>
            {renderEnrollmentTable(
              roleEnrollments,
              'No gap or role core course enrollments yet.'
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card">
            <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
              <h2 className="text-base font-semibold text-slate-900">
                Additional Course Enrollments ({additionalEnrollments.length})
              </h2>
              <p className="text-xs text-slate-500">
                Elective and supplementary courses tracked outside your target role gaps.
              </p>
            </div>
            {renderEnrollmentTable(
              additionalEnrollments,
              'No additional or elective enrollments yet.'
            )}
          </section>
        </>
      )}

      <SlideOver
        open={quizOpen}
        title={quizData?.title ?? 'Course Assessment Quiz'}
        subtitle={`${quizData?.skill_name ?? ''}${
          quizData?.pass_threshold !== undefined
            ? ` · Pass threshold: ${quizData.pass_threshold}%`
            : ''
        }`}
        onClose={resetQuizState}
        width="lg"
        footer={
          quizResult ? (
            <button
              type="button"
              onClick={resetQuizState}
              className="lms-btn-primary"
            >
              Close
            </button>
          ) : (
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                {allQuestionsAnswered
                  ? 'Ready to submit.'
                  : 'Answer all questions to submit'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetQuizState}
                  disabled={quizSubmitting}
                  className="lms-btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!allQuestionsAnswered || quizSubmitting}
                  onClick={() => void handleSubmitQuiz()}
                  className="lms-btn-primary"
                >
                  {quizSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>{quizSubmitting ? 'Submitting...' : 'Submit Quiz'}</span>
                </button>
              </div>
            </div>
          )
        }
      >
        {quizResult ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Assessment Score
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums text-slate-900">
                  {quizResult.score} / {quizResult.max_score}
                </p>
                <p className="mt-0.5 text-sm font-semibold tabular-nums text-slate-600">
                  {Math.round(
                    quizResult.max_score > 0
                      ? (quizResult.score / quizResult.max_score) * 100
                      : 0
                  )}
                  %
                </p>
              </div>
              <span
                className={`lms-badge px-3 py-1 text-sm ${
                  quizResult.passed
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {quizResult.passed ? 'Passed' : 'Not Passed'}
              </span>
            </div>

            {quizResult.passed && quizResult.skill_verified && (
              <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <SkillTag
                    name={quizData?.skill_name ?? 'Skill'}
                    verified
                  />
                  <span className="text-sm font-semibold text-emerald-900">
                    Skill verified: {quizData?.skill_name ?? 'Course skill'}
                  </span>
                </div>
                <p className="text-xs text-emerald-800">
                  Enrollment updated to{' '}
                  <strong>{quizResult.enrollment?.status ?? 'Completed'}</strong>
                  {quizResult.enrollment?.assessment_score !== undefined
                    ? ` (${quizResult.enrollment.assessment_score}%)`
                    : ''}
                  .
                </p>
              </div>
            )}

            {!quizResult.passed && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                You can retake the quiz. Your enrollment and skills remain unchanged.
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {quizError && (
              <div
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
                <span>{quizError}</span>
              </div>
            )}

            {quizQuestions.map((question, qIndex) => (
              <fieldset
                key={question.question_id}
                role="radiogroup"
                aria-labelledby={`quiz-q-${question.question_id}`}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <legend
                    id={`quiz-q-${question.question_id}`}
                    className="text-sm font-semibold text-slate-900"
                  >
                    {qIndex + 1}. {question.question_text}
                  </legend>
                  <span className="shrink-0 rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
                    {question.points} pt{question.points === 1 ? '' : 's'}
                  </span>
                </div>

                <div className="space-y-2">
                  {question.options.map((option, optIndex) => {
                    const inputId = `quiz-q-${question.question_id}-opt-${optIndex}`;
                    const checked = quizAnswers[question.question_id] === optIndex;
                    return (
                      <label
                        key={inputId}
                        htmlFor={inputId}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors ${
                          checked
                            ? 'border-indigo-500 bg-indigo-50/70 text-indigo-950'
                            : 'border-slate-200 bg-slate-50/50 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50/30'
                        }`}
                      >
                        <input
                          id={inputId}
                          type="radio"
                          name={`quiz-q-${question.question_id}`}
                          value={optIndex}
                          checked={checked}
                          onChange={() =>
                            setQuizAnswers((prev) => ({
                              ...prev,
                              [question.question_id]: optIndex,
                            }))
                          }
                          className="h-4 w-4 border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span>{option}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </SlideOver>
    </div>
  );
}
