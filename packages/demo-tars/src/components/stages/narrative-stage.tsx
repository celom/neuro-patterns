import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow } from './stage-card';

export function NarrativeStage({ data }: { data: TarsStageStates['narrative'] }) {
  return (
    <StageCard label="Narrative" active={data.episodeCount > 0}>
      <StageRow label="coherence" value={data.coherence.toFixed(2)} />
      <StageRow label="episodes" value={String(data.episodeCount)} />
      {data.summary && (
        <div style={{ fontSize: 9, color: 'var(--color-text-dim)', marginTop: 4, lineHeight: 1.5 }}>
          {data.summary}
        </div>
      )}
    </StageCard>
  );
}
