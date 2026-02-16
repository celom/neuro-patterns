import type { DialStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: DialStageState | null;
}

const CHANNEL_LABELS: Record<string, string> = {
  dopamine: 'DA',
  norepinephrine: 'NE',
  acetylcholine: 'ACh',
  serotonin: '5-HT',
};

export function DialStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-xs">
      {Object.entries(data.channels).map(([ch, levels]) => (
        <div key={ch} className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <span className="text-text-secondary">
              {CHANNEL_LABELS[ch] ?? ch}
            </span>
            <span className="font-mono">{levels.effective.toFixed(2)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-stage-dial transition-all duration-300"
              style={{ width: `${Math.min(100, levels.effective * 100)}%` }}
            />
          </div>
        </div>
      ))}
      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>Drives: {data.lastDriveCount}</span>
        <span>Ticks: {data.tickCount}</span>
      </div>
    </div>
  );
}
