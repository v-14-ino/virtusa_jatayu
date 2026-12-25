import { CheckCircle2, X } from 'lucide-react';
import type { Proficiency } from '../types';

export type SkillTagVariant = 'verified' | 'current' | 'gap' | 'warning' | 'neutral';

interface SkillTagProps {
  name: string;
  proficiency?: Proficiency | null;
  verified?: boolean;
  variant?: SkillTagVariant;
  detail?: string;
  onRemove?: () => void;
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
  onRemove,
}: SkillTagProps) {
  const resolvedVariant: SkillTagVariant = verified ? 'verified' : variant;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${VARIANT_CLASSES[resolvedVariant]}`}
    >
      {verified && (
        <CheckCircle2
          className="h-3.5 w-3.5 shrink-0 text-emerald-600"
          aria-hidden="true"
        />
      )}
      <span>{name}</span>
      {proficiency && (
        <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[11px] font-semibold">
          {proficiency}
        </span>
      )}
      {detail && <span className="text-[11px] opacity-80">{detail}</span>}
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${name}`}
          className="ml-0.5 rounded-full p-0.5 text-current opacity-60 transition-opacity hover:bg-white/60 hover:opacity-100"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      )}
    </span>
  );
}
