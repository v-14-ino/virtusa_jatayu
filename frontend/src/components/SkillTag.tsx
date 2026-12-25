import type { Proficiency } from '../types';

export type SkillTagVariant = 'verified' | 'current' | 'gap' | 'warning' | 'neutral';

interface SkillTagProps {
  name: string;
  proficiency?: Proficiency | null;
  verified?: boolean;
  variant?: SkillTagVariant;
  detail?: string;
}

const VARIANT_CLASSES: Record<SkillTagVariant, string> = {
  verified: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  current: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  gap: 'border-rose-200 bg-rose-50 text-rose-800',
  warning: 'border-amber-200 bg-amber-50 text-amber-800',
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
};

export function SkillTag({
  name,
  proficiency,
  verified = false,
  variant = 'neutral',
  detail,
}: SkillTagProps) {
  const resolvedVariant: SkillTagVariant = verified ? 'verified' : variant;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${VARIANT_CLASSES[resolvedVariant]}`}
    >
      {verified && (
        <svg
          className="h-3.5 w-3.5 text-emerald-600"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
            clipRule="evenodd"
          />
        </svg>
      )}
      <span>{name}</span>
      {proficiency && (
        <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[11px] font-semibold">
          {proficiency}
        </span>
      )}
      {detail && <span className="text-[11px] opacity-80">{detail}</span>}
    </span>
  );
}
