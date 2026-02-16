import { usePipeline } from '../pipeline/use-pipeline';

export function StatsBar() {
  const { state } = usePipeline();
  const { stats, consolidationCount } = state;

  return (
    <footer className="flex items-center gap-3 sm:gap-6 px-4 sm:px-6 py-2 border-t border-border-default bg-bg-secondary text-xs text-text-secondary flex-wrap">
      <Stat label="Processed" value={stats.totalProcessed} />
      <Stat
        label="Alerts"
        value={stats.alertCount}
        color="text-red-400"
      />
      <Stat
        label="Queued"
        value={stats.queueCount}
        color="text-amber-400"
      />
      <Stat
        label="Archived"
        value={stats.archiveCount}
        color="text-blue-400"
      />
      <Stat
        label="Dismissed"
        value={stats.dismissCount}
        color="text-gray-400"
      />
      <Stat
        label="Avg Priority"
        value={stats.avgPriority.toFixed(1)}
      />
      <Stat
        label="Avg Confidence"
        value={(stats.avgConfidence * 100).toFixed(0) + '%'}
      />
      <Stat label="Consolidations" value={consolidationCount} />
      <div className="h-3 w-px bg-border-default" />
      <Stat
        label="Engaged"
        value={state.userFeedback.engagedCount}
        color="text-emerald-400"
      />
      <Stat
        label="Dismissed"
        value={state.userFeedback.dismissedCount}
        color="text-gray-400"
      />
    </footer>
  );
}

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span>{label}:</span>
      <span className={`font-mono font-medium ${color ?? 'text-text-primary'}`}>
        {value}
      </span>
    </div>
  );
}
