interface ProgressBarProps {
  percent: number;
  label?: string;
}

export function ProgressBar({
  percent,
  label = 'Gap Closure Progress',
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs font-medium">
        <span className="text-slate-600">{label}</span>
        <span className="font-semibold text-slate-900 tabular-nums">{clamped}%</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200/80"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ease-out ${
            clamped === 100
              ? 'bg-gradient-to-r from-emerald-500 to-teal-500'
              : 'bg-gradient-to-r from-indigo-600 to-sky-500'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
