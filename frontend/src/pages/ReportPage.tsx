import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  downloadReportPdfApi,
  extractApiErrorMessage,
  getRoadmapApi,
} from '../api/client';
import { useLearner } from '../context/LearnerContext';
import { ProgressBar } from '../components/ProgressBar';
import { SkillTag } from '../components/SkillTag';
import type { Enrollment, EnrollmentStatus, RoadmapStep } from '../types';

const STATUS_OPTIONS: EnrollmentStatus[] = [
  'Not Started',
  'In Progress',
  'Completed',
];

interface DraftRow {
  status: EnrollmentStatus;
  score: string;
}

export function ReportPage() {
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
  const [notice, setNotice] = useState<string | null>(null);
  const [roadmapPreview, setRoadmapPreview] = useState<RoadmapStep[]>([]);
  const [downloadingPdf, setDownloadingPdf] = useState<boolean>(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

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
    } catch (err) {
      setPdfError(extractApiErrorMessage(err));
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
      for (const e of report.enrollments) {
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
    setNotice(null);
  };

  const handleSaveEnrollment = async (enrollment: Enrollment) => {
    setNotice(null);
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

    try {
      await updateEnrollment(enrollment.course_id, {
        status: draft.status,
        assessment_score: parsedScore,
      });
      if (draft.status === 'Completed' && parsedScore !== null && parsedScore >= 60) {
        setNotice(
          `Completed "${enrollment.title ?? `Course #${enrollment.course_id}`}" with ${parsedScore}%. Skill "${enrollment.skill_name ?? ''}" is now verified!`
        );
      } else {
        setNotice(
          `Updated enrollment status for "${enrollment.title ?? `Course #${enrollment.course_id}`}".`
        );
      }
    } catch {
      return;
    }
  };

  const roleSkillIds = new Set<number>(
    (targetRole?.required_skills ?? []).map((s) => s.skill_id)
  );
  const roleSkillNames = new Set<string>(
    (targetRole?.required_skills ?? []).map((s) => s.skill_name.toLowerCase())
  );
  const gapCourseIds = new Set<number>(
    (report?.recommendations.gap_recommendations ?? []).flatMap((g) =>
      g.courses.map((c) => c.course_id)
    )
  );

  const roleEnrollments = (report?.enrollments ?? []).filter(
    (e) =>
      gapCourseIds.has(e.course_id) ||
      (e.skill_name !== undefined &&
        roleSkillNames.has(e.skill_name.toLowerCase()))
  );
  const roleEnrollmentIds = new Set<number>(
    roleEnrollments.map((e) => e.course_id)
  );
  const additionalEnrollments = (report?.enrollments ?? []).filter(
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
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-6 py-3 font-semibold">Course</th>
              <th className="px-6 py-3 font-semibold">Skill</th>
              <th className="px-6 py-3 font-semibold">Status</th>
              <th className="px-6 py-3 font-semibold">Score (0–100)</th>
              <th className="px-6 py-3 font-semibold">Action</th>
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
              return (
                <tr
                  key={enrollment.enrollment_id}
                  className="hover:bg-slate-50/60"
                >
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-slate-900">
                      {enrollment.title ?? `Course #${enrollment.course_id}`}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      Pass threshold: 60%
                    </p>
                  </td>
                  <td className="px-6 py-3.5 text-slate-700">
                    {enrollment.skill_name ?? '—'}
                  </td>
                  <td className="px-6 py-3.5">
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
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-6 py-3.5">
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
                      className={`w-24 rounded-lg border px-2.5 py-1.5 text-xs tabular-nums focus:outline-none focus:ring-1 ${
                        scoreInvalid
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500'
                          : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500'
                      }`}
                    />
                    {scoreInvalid && (
                      <p className="mt-1 text-[11px] text-rose-600">
                        0–100 only
                      </p>
                    )}
                  </td>
                  <td className="px-6 py-3.5">
                    <button
                      type="button"
                      disabled={loading || scoreInvalid}
                      onClick={() => void handleSaveEnrollment(enrollment)}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Update
                    </button>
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
            Consolidated Learning Report
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track role skills, remaining gaps, gap course assessments, additional enrollments, and readiness.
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
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{downloadingPdf ? 'Generating PDF...' : 'Download PDF Report'}</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshReport()}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            Refresh Report
          </button>
        </div>
      </div>

      {!hasTargetRole && report && (
        <p className="-mt-4 text-right text-xs text-slate-500">
          Select a target role first to enable PDF download.
        </p>
      )}

      {pdfError && (
        <div
          className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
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

      {loading && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          role="status"
        >
          Refreshing consolidated report...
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

      {!report ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No report available without an active learner.
          </p>
          <Link
            to="/"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
          >
            Go to Profile &rarr;
          </Link>
        </div>
      ) : report.learner.target_role_id === null ||
        !report.learner.target_role ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-semibold text-slate-800">
            No target role selected. Choose one on Profile to see gaps and progress.
          </p>
          <Link
            to="/"
            className="mt-4 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to Profile &rarr;
          </Link>
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  Target Role: {report.learner.target_role ?? 'Unassigned'}
                  {targetRole?.category && !targetRole.is_custom
                    ? ` · ${targetRole.category}`
                    : ''}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {report.learner.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Generated {new Date(report.generated_at).toLocaleString()}
                </p>
              </div>
              <div className="w-full max-w-xs">
                <ProgressBar
                  percent={report.progress_percent}
                  label="Gaps Closed Progress"
                />
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">
                Current Skills ({report.current_skills.length})
              </h3>
              {report.current_skills.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500">
                  No skills recorded yet.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.current_skills.map((skill) => (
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

            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-base font-semibold text-slate-900">
                Remaining Skill Gaps ({report.gaps.length})
              </h3>
              {report.gaps.length === 0 ? (
                <p className="mt-3 text-sm font-medium text-emerald-700">
                  All required skills for {report.learner.target_role} are satisfied!
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap gap-2">
                  {report.gaps.map((gap) => (
                    <SkillTag
                      key={gap.skill_id}
                      name={gap.skill_name}
                      proficiency={gap.required_proficiency}
                      variant={gap.current_proficiency ? 'warning' : 'gap'}
                      detail={
                        gap.current_proficiency
                          ? `(have ${gap.current_proficiency})`
                          : '(missing)'
                      }
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Gap &amp; Role Course Enrollments ({roleEnrollments.length})
                </h3>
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

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                Additional Course Enrollments ({additionalEnrollments.length})
              </h3>
              <p className="text-xs text-slate-500">
                Elective and supplementary courses tracked outside your target role gaps.
              </p>
            </div>
            {renderEnrollmentTable(
              additionalEnrollments,
              'No additional or elective enrollments yet.'
            )}
          </section>

          {roadmapPreview.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Roadmap Preview
                </h3>
                <Link
                  to="/roadmap"
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  View full roadmap &rarr;
                </Link>
              </div>
              <ol className="mt-3 space-y-2">
                {roadmapPreview.map((step) => (
                  <li
                    key={step.course_id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 tabular-nums">
                        {step.step}
                      </span>
                      <span className="font-medium text-slate-900">
                        {step.title}
                      </span>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200">
                      {step.status}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h3 className="text-base font-semibold text-slate-900">
              Recommended Gap Courses Summary
            </h3>
            {report.recommendations.gap_recommendations.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No outstanding gap course recommendations.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {report.recommendations.gap_recommendations.map((group) => (
                  <div
                    key={group.skill_id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-4"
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
                          <span>{course.title}</span>
                          <span className="shrink-0 text-slate-400 tabular-nums">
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
        </>
      )}
    </div>
  );
}
