import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  RefreshCw,
  Route,
  Sparkles,
  Target,
} from 'lucide-react';
import { useLearner } from '../context/LearnerContext';
import { useToast } from '../components/Toast';
import { CourseCard } from '../components/CourseCard';
import { Skeleton, SkeletonCard } from '../components/Skeleton';

export function RecommendationsPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const {
    learner,
    targetRole,
    gaps,
    recommendations,
    enrollments,
    loading,
    error,
    clearError,
    enrollCourse,
    refreshReport,
  } = useLearner();

  const [enrollingId, setEnrollingId] = useState<number | null>(null);

  const handleEnroll = async (courseId: number, courseTitle: string) => {
    clearError();
    setEnrollingId(courseId);
    try {
      await enrollCourse(courseId);
      toast.success(`Enrolled in "${courseTitle}". Track progress on Report.`);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : `Failed to enroll in "${courseTitle}".`
      );
    } finally {
      setEnrollingId(null);
    }
  };

  const { gap_recommendations, additional_courses } = recommendations;
  const relatedCourses = additional_courses.filter(
    (c) => c.relation === 'role_related'
  );
  const otherCourses = additional_courses.filter((c) => c.relation === 'other');

  if (loading && !learner) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
          <SkeletonCard lines={3} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Course Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Core courses mapped to every open skill gap, plus curated additional learning.
          </p>
        </div>
        {learner && targetRole && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="lms-btn border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
            >
              <Route className="h-4 w-4" aria-hidden="true" />
              <span>View Learning Roadmap</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/report')}
              className="lms-btn-primary"
            >
              <span>Open Report</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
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

      {!learner || !targetRole ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Compass className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-base font-semibold text-slate-900">
            Select a target role on Profile first
          </p>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            We will match courses to your open gaps once you confirm a target role.
          </p>
          <Link to="/" className="lms-btn-primary mt-5">
            <span>Go to Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-slate-200/80 bg-white px-5 py-3.5 text-sm shadow-card">
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-indigo-600" aria-hidden="true" />
              <span className="text-slate-500">Target role:</span>
              <span className="font-semibold text-slate-900">
                {targetRole.role_name}
              </span>
            </div>
            <div className="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <div>
              <span className="text-slate-500">Open gaps:</span>{' '}
              <span className="font-semibold tabular-nums text-rose-700">
                {gaps.length}
              </span>
            </div>
            <div className="hidden h-4 w-px bg-slate-200 sm:block" aria-hidden="true" />
            <div>
              <span className="text-slate-500">Active enrollments:</span>{' '}
              <span className="font-semibold tabular-nums text-indigo-700">
                {enrollments.length}
              </span>
            </div>
          </div>

          <section className="space-y-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-lg font-semibold text-slate-900">
                Recommended for your gaps
              </h2>
            </div>

            {gap_recommendations.length === 0 ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-6 text-sm text-emerald-900">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
                <span>
                  All required skills for{' '}
                  <span className="font-semibold">{targetRole.role_name}</span> are met! Explore additional courses below to keep growing.
                </span>
              </div>
            ) : (
              <div className="space-y-6">
                {gap_recommendations.map((group) => {
                  const gapInfo = gaps.find((g) => g.skill_id === group.skill_id);
                  return (
                    <div key={group.skill_id} className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-card">
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-semibold text-slate-900">
                            {group.skill_name}
                          </span>
                          <span className="lms-badge border-slate-200 bg-slate-100 text-slate-600 tabular-nums">
                            {group.courses.length} course
                            {group.courses.length === 1 ? '' : 's'}
                          </span>
                        </div>
                        {gapInfo && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="lms-badge border-slate-200 bg-slate-50 text-slate-600">
                              Current: {gapInfo.current_proficiency ?? 'None'}
                            </span>
                            <span className="lms-badge border-rose-200 bg-rose-50 text-rose-700">
                              Required: {gapInfo.required_proficiency}
                            </span>
                          </div>
                        )}
                      </div>

                      {group.courses.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                          No remaining uncompleted courses mapped to {group.skill_name}.
                        </div>
                      ) : (
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {group.courses.map((course) => {
                            const existingEnrollment = enrollments.find(
                              (e) => e.course_id === course.course_id
                            );
                            return (
                              <CourseCard
                                key={course.course_id}
                                course={course}
                                skillName={group.skill_name}
                                relationBadge="core"
                                enrollment={existingEnrollment}
                                loading={enrollingId === course.course_id}
                                disabled={loading}
                                onEnroll={(id) =>
                                  void handleEnroll(id, course.title)
                                }
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-6 border-t border-slate-200 pt-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                </span>
                <h2 className="text-lg font-semibold text-slate-900">
                  Additional courses
                </h2>
              </div>
              <span className="lms-badge border-slate-200 bg-white text-slate-600 tabular-nums">
                Showing {additional_courses.length} of 10 max
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  Related to {targetRole.role_name}
                </h3>
                <span className="lms-badge border-emerald-200 bg-emerald-50 text-emerald-700 tabular-nums">
                  {relatedCourses.length} course
                  {relatedCourses.length === 1 ? '' : 's'}
                </span>
              </div>
              {relatedCourses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
                  No additional role-related courses available right now.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {relatedCourses.map((course) => {
                    const existingEnrollment = enrollments.find(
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
                        enrollment={existingEnrollment}
                        loading={enrollingId === course.course_id}
                        disabled={loading}
                        onEnroll={(id) => void handleEnroll(id, course.title)}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-800">
                  Other / Elective courses
                </h3>
                <span className="lms-badge border-slate-200 bg-slate-100 text-slate-700 tabular-nums">
                  {otherCourses.length} course
                  {otherCourses.length === 1 ? '' : 's'}
                </span>
              </div>
              {otherCourses.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
                  No elective courses shown under the cap.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {otherCourses.map((course) => {
                    const existingEnrollment = enrollments.find(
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
                        enrollment={existingEnrollment}
                        loading={enrollingId === course.course_id}
                        disabled={loading}
                        onEnroll={(id) => void handleEnroll(id, course.title)}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
