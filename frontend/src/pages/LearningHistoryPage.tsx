
import { useLearner } from '../context/LearnerContext';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  CircleDashed,
  RefreshCw,
} from 'lucide-react';
import type { EnrollmentStatus } from '../types';

const STATUS_STYLE: Record<EnrollmentStatus, string> = {
  'Not Started': 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function LearningHistoryPage() {
  const { report, loading, error, refreshReport } = useLearner();

  const courses = report?.enrollments ?? [];

  const completed = courses.filter(
    (course) => course.status === 'Completed'
  ).length;

  const inProgress = courses.filter(
    (course) => course.status === 'In Progress'
  ).length;

  const notStarted = courses.filter(
    (course) => course.status === 'Not Started'
  ).length;

  if (loading && !report) {
    return <p className="p-6 text-slate-500">Loading learning history...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            My Learning History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your enrolled courses and learning progress.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshReport()}
          disabled={loading}
          className="lms-btn-secondary"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lms-card">
          <BookOpen className="h-5 w-5 text-indigo-600" />
          <p className="mt-2 text-sm text-slate-500">Total Courses</p>
          <p className="text-2xl font-bold">{courses.length}</p>
        </div>

        <div className="lms-card">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          <p className="mt-2 text-sm text-slate-500">Completed</p>
          <p className="text-2xl font-bold">{completed}</p>
        </div>

        <div className="lms-card">
          <Clock className="h-5 w-5 text-amber-600" />
          <p className="mt-2 text-sm text-slate-500">In Progress</p>
          <p className="text-2xl font-bold">{inProgress}</p>
        </div>

        <div className="lms-card">
          <CircleDashed className="h-5 w-5 text-slate-500" />
          <p className="mt-2 text-sm text-slate-500">Not Started</p>
          <p className="text-2xl font-bold">{notStarted}</p>
        </div>
      </div>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">Course History</h2>
          <p className="mt-1 text-xs text-slate-500">
            Your personal course enrollment and assessment details.
          </p>
        </div>

        {courses.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No enrolled courses yet. Enroll in a course to see your history.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Skill</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Assessment Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.map((course) => (
                  <tr key={course.enrollment_id}>
                    <td className="px-5 py-4 font-semibold text-slate-900">
                      {course.title ?? `Course #${course.course_id}`}
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.skill_name ?? '—'}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                          STATUS_STYLE[course.status]
                        }`}
                      >
                        {course.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-600">
                      {course.assessment_score != null
                        ? `${course.assessment_score}%`
                        : 'Not available'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default LearningHistoryPage;

