import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow, StageBar } from './stage-card';

export function ObserverStage({ data }: { data: TarsStageStates['observer'] }) {
  const isHighDivergence = data.divergenceScore > 20;

  return (
    <StageCard label="Observer" active={data.divergenceScore > 0}>
      <StageRow label="claimed" value={data.selfReportValue.toFixed(0)} />
      <StageRow label="actual" value={data.observationValue.toFixed(0)} />
      <StageRow
        label="divergence"
        value={isHighDivergence ? 'HIGH' : data.divergenceScore.toFixed(1)}
        color={isHighDivergence ? 'var(--color-status-error)' : undefined}
      />
      <StageBar
        value={data.divergenceScore}
        max={100}
        color={isHighDivergence ? 'var(--color-status-error)' : 'var(--color-status-nominal)'}
      />
    </StageCard>
  );
}
