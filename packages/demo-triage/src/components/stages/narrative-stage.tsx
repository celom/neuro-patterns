import type { NarrativeStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: NarrativeStageState | null;
}

export function NarrativeStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex justify-between">
        <span className="text-text-secondary">Coherence</span>
        <span className="font-mono">{data.coherence.toFixed(2)}</span>
      </div>
      <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full bg-stage-narrative transition-all duration-300"
          style={{ width: `${Math.min(100, data.coherence * 100)}%` }}
        />
      </div>
      <div className="flex justify-between">
        <span className="text-text-secondary">Episodes</span>
        <span className="font-mono">{data.episodeCount}</span>
      </div>
      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>Salience: {data.totalSalience.toFixed(1)}</span>
        <span>{data.reconstructedAt !== null ? 'Active' : 'Idle'}</span>
      </div>
    </div>
  );
}
