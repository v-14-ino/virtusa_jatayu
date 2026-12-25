import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLearner } from '../context/LearnerContext';
import { CourseCard } from '../components/CourseCard';

export function RecommendationsPage() {
  const navigate = useNavigate();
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
  } = useLearner();

  const [notice, setNotice] = useState<string | null>(null);

  const handleEnroll = async (courseId: number, courseTitle: string) => {
    setNotice(null);
    clearError();
    try {
      await enrollCourse(courseId);
      setNotice(`Enrolled in "${courseTitle}". Track progress on the Report page.`);
    } catch {
      return;
    }
  };

  const { gap_recommendations, additional_courses } = recommendations;
  const relatedCourses = additional_courses.filter(
    (c) => c.relation === 'role_related'
  );
  const otherCourses = additional_courses.filter((c) => c.relation === 'other');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Course Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Core courses mapped to every open skill gap, plus curated additional courses.
          </p>
        </div>
        {learner && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
            >
              <span>View Learning Roadmap</span>
              <span aria-hidden="true">&rarr;</span>
            </button>
            <Link
              to="/report"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
            >
              <span>Open Report &amp; Assessments</span>
              <span aria-hidden="true">&rarr;</span>
            </Link>
          </div>
        )}
      </div>

      {loading && (
        <div
          className="rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-800"
          role="status"
        >
          Loading recommendations...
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
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          <span>{notice}</span>
          <Link to="/report" className="font-semibold text-emerald-900 underline">
            Go to Report
          </Link>
        </div>
      )}

      {!learner || !targetRole ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            No active learner found.
          </p>
          <Link
            to="/"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:underline"
          >
            Go to Profile &rarr;
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm shadow-sm">
            <div>
              <span className="text-slate-500">Target role:</span>{' '}
              <span className="font-semibold text-slate-900">
                {targetRole.role_name}
              </span>
            </div>
            <div className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <span className="text-slate-500">Open gaps:</span>{' '}
              <span className="font-semibold text-rose-700 tabular-nums">
                {gaps.length}
              </span>
            </div>
            <div className="h-4 w-px bg-slate-200" aria-hidden="true" />
            <div>
              <span className="text-slate-500">Active enrollments:</span>{' '}
              <span className="font-semibold text-indigo-700 tabular-nums">
                {enrollments.length}
              </span>
            </div>
          </div>

          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Recommended for your gaps
            </h2>
            {gap_recommendations.length === 0 ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-800">
                All required skills for{' '}
                <span className="font-semibold">{targetRole.role_name}</span> are met! Explore additional courses below to keep growing.
              </div>
            ) : (
              gap_recommendations.map((group) => {
                const gapInfo = gaps.find((g) => g.skill_id === group.skill_id);
                return (
                  <div key={group.skill_id} className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-800">
                        {group.skill_name}
                      </h3>
                      {gapInfo && (
                        <span className="text-xs font-medium text-slate-500">
                          Target level:{' '}
                          <span className="font-semibold text-rose-700">
                            {gapInfo.required_proficiency}
                          </span>
                          {gapInfo.current_proficiency
                            ? ` (currently ${gapInfo.current_proficiency})`
                            : ' (missing)'}
                        </span>
                      )}
                    </div>

                    {group.courses.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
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
              })
            )}
          </section>

          <section className="space-y-5 border-t border-slate-200 pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-900">
                Additional courses
              </h2>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                Showing {additional_courses.length} of 10 max
              </span>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700">
                Related to {targetRole.role_name}
              </h3>
              {relatedCourses.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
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
                        disabled={loading}
                        onEnroll={(id) => void handleEnroll(id, course.title)}
                      />
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-700">
                Other / Elective courses
              </h3>
              {otherCourses.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-500">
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
