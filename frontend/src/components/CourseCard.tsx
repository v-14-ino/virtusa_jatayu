import { Clock, Loader2 } from 'lucide-react';
import type { AdditionalCourseRelation, CourseRecommendation, Enrollment } from '../types';

interface CourseCardProps {
  course: CourseRecommendation;
  skillName: string;
  enrollment?: Enrollment;
  relationBadge?: AdditionalCourseRelation | 'core';
  onEnroll: (courseId: number) => void;
  disabled?: boolean;
  loading?: boolean;
}

const LEVEL_STYLES: Record<CourseRecommendation['level'], string> = {
  Beginner: 'bg-sky-50 text-sky-700 border-sky-200',
  Intermediate: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Advanced: 'bg-violet-50 text-violet-700 border-violet-200',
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
  loading = false,
}: CourseCardProps) {
  const effectiveBadge = relationBadge ?? course.relation;

  return (
    <div className="group flex flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-5 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-card-hover">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${LEVEL_STYLES[course.level]}`}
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
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {course.duration_hours} hrs
          </span>
          {typeof course.pass_threshold === 'number' && (
            <span className="text-xs text-slate-400 tabular-nums">
              Pass: {course.pass_threshold}%
            </span>
          )}
        </div>

        <h4 className="mt-3 text-[15px] font-semibold leading-snug text-slate-900 transition-colors group-hover:text-indigo-700">
          {course.title}
        </h4>
        <p className="mt-1.5 text-xs text-slate-500">
          Skill: <span className="font-medium text-slate-700">{skillName}</span>
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        {enrollment ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[enrollment.status]}`}
            >
              {enrollment.status}
            </span>
            {typeof enrollment.assessment_score === 'number' && (
              <span className="text-xs font-semibold text-slate-700 tabular-nums">
                Score: {enrollment.assessment_score}%
              </span>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled || loading}
            onClick={() => onEnroll(course.course_id)}
            className="lms-btn-primary w-full"
          >
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{loading ? 'Enrolling...' : 'Enroll'}</span>
          </button>
        )}
      </div>
    </div>
  );
}
