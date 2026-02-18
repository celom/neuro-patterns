import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow, StageBar } from './stage-card';

export function RepertoireStage({ data }: { data: TarsStageStates['repertoire'] }) {
  return (
    <StageCard label="Repertoire" active={data.members.length > 0}>
      {data.members.map(m => (
        <div key={m.id}>
          <StageRow label={m.id.replace('-', ' ')} value={m.reading.toFixed(0)} />
          <StageBar value={m.reading} max={100} color="var(--color-tars-accent)" />
        </div>
      ))}
      <StageRow
        label="disagreement"
        value={`${(data.disagreement * 100).toFixed(0)}%`}
        color={data.disagreement > 0.3 ? 'var(--color-status-alert)' : undefined}
      />
    </StageCard>
  );
}
