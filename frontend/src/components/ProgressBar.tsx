interface ProgressBarProps {
  percent: number;
  label?: string;
}

export function ProgressBar({ percent, label = 'Gap Closure Progress' }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
        <span className="text-slate-600">{label}</span>
        <span className="text-slate-900 tabular-nums">{clamped}%</span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            clamped === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
          }`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
