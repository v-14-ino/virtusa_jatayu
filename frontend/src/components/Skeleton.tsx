interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = 'h-4 w-full' }: SkeletonProps) {
  return <div className={`lms-skeleton ${className}`} aria-hidden="true" />;
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div
      className="lms-card space-y-3"
      role="status"
      aria-label="Loading content"
    >
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="h-6 w-2/3" />
      <div className="space-y-2 pt-1">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={`h-3.5 ${idx === lines - 1 ? 'w-3/4' : 'w-full'}`}
          />
        ))}
      </div>
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function SkeletonTable({
  rows = 5,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-card"
      role="status"
      aria-label="Loading table"
    >
      <div className="border-b border-slate-100 bg-slate-50 px-5 py-3">
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }).map((_, idx) => (
            <Skeleton key={idx} className="h-3.5 w-20" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-slate-100 px-5">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className="grid gap-4 py-4"
            style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: columns }).map((_, colIdx) => (
              <Skeleton
                key={colIdx}
                className={`h-4 ${colIdx === 0 ? 'w-3/4' : 'w-1/2'}`}
              />
            ))}
          </div>
        ))}
      </div>
      <span className="sr-only">Loading table...</span>
    </div>
  );
}

export function SkeletonChart() {
  const heights = ['45%', '75%', '60%', '90%', '50%', '70%', '35%'];
  return (
    <div
      className="lms-card space-y-4"
      role="status"
      aria-label="Loading chart"
    >
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-44" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="flex h-48 items-end gap-3 pt-4">
        {heights.map((height, idx) => (
          <div
            key={idx}
            className="lms-skeleton flex-1 rounded-t-md"
            style={{ height }}
            aria-hidden="true"
          />
        ))}
      </div>
      <span className="sr-only">Loading chart...</span>
    </div>
  );
}
