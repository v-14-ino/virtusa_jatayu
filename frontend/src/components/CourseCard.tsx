import type { AdditionalCourseRelation, CourseRecommendation, Enrollment } from '../types';

interface CourseCardProps {
  course: CourseRecommendation;
  skillName: string;
  enrollment?: Enrollment;
  relationBadge?: AdditionalCourseRelation | 'core';
  onEnroll: (courseId: number) => void;
  disabled?: boolean;
}

const LEVEL_STYLES: Record<CourseRecommendation['level'], string> = {
  Beginner: 'bg-sky-50 text-sky-700 border-sky-200',
  Intermediate: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Advanced: 'bg-purple-50 text-purple-700 border-purple-200',
};

const RELATION_STYLES: Record<AdditionalCourseRelation | 'core', string> = {
  core: 'bg-rose-50 text-rose-700 border-rose-200',
  related: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  elective: 'bg-slate-100 text-slate-700 border-slate-200',
};

const RELATION_LABELS: Record<AdditionalCourseRelation | 'core', string> = {
  core: 'Gap Core',
  related: 'Role Related',
  elective: 'Elective',
};

const STATUS_STYLES: Record<Enrollment['status'], string> = {
  'Not Started': 'bg-slate-100 text-slate-700 border-slate-200',
  'In Progress': 'bg-amber-50 text-amber-800 border-amber-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

export function CourseCard({
  course,
  skillName,
  enrollment,
  relationBadge,
  onEnroll,
  disabled = false,
}: CourseCardProps) {
  const effectiveBadge = relationBadge ?? course.relation;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${LEVEL_STYLES[course.level]}`}
          >
            {course.level}
          </span>
          {effectiveBadge && (
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${RELATION_STYLES[effectiveBadge]}`}
            >
              {RELATION_LABELS[effectiveBadge]}
            </span>
          )}
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {course.duration_hours} hrs
          </span>
          {typeof course.pass_threshold === 'number' && (
            <span className="text-xs text-slate-400 tabular-nums">
              Pass: {course.pass_threshold}%
            </span>
          )}
        </div>

        <h4 className="mt-3 text-base font-semibold text-slate-900">
          {course.title}
        </h4>
        <p className="mt-1 text-xs text-slate-500">
          Skill: <span className="font-medium text-slate-700">{skillName}</span>
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        {enrollment ? (
          <div className="flex w-full items-center justify-between">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[enrollment.status]}`}
            >
              {enrollment.status}
            </span>
            {typeof enrollment.assessment_score === 'number' && (
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Score: {enrollment.assessment_score}%
              </span>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => onEnroll(course.course_id)}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Enroll
          </button>
        )}
      </div>
    </div>
  );
}
