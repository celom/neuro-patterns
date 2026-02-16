import type { StanceStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: StanceStageState | null;
}

const STANCE_LABELS: Record<string, string> = {
  physical: 'Physical',
  design: 'Design',
  intentional: 'Intentional',
};

const STANCE_COLORS: Record<string, string> = {
  physical: 'text-text-secondary',
  design: 'text-stage-stance/70',
  intentional: 'text-stage-stance',
};

export function StanceStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex justify-between items-center">
        <span className="text-text-secondary">Stance</span>
        <span
          className={`font-semibold ${STANCE_COLORS[data.currentStance] ?? 'text-text-primary'}`}
        >
          {STANCE_LABELS[data.currentStance] ?? data.currentStance}
        </span>
      </div>

      <div className="flex justify-between">
        <span className="text-text-secondary">Accuracy</span>
        <span className="font-mono">{data.accuracy.toFixed(2)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full bg-stage-stance transition-all duration-300"
          style={{ width: `${Math.min(100, data.accuracy * 100)}%` }}
        />
      </div>

      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>B: {data.belief.toFixed(0)}</span>
        <span>D: {data.desire.toFixed(0)}</span>
        <span>P: {data.prediction.toFixed(0)}</span>
      </div>
    </div>
  );
}
