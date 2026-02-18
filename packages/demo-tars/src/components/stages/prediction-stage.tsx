import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow } from './stage-card';

export function PredictionStage({ data }: { data: TarsStageStates['predictor'] }) {
  const absError = Math.abs(data.error);
  const isSurprise = absError > 20;

  return (
    <StageCard label="Prediction" active={absError > 0}>
      <StageRow label="predicted" value={data.predicted.toFixed(1)} />
      <StageRow label="actual" value={data.actual.toFixed(1)} />
      <StageRow
        label="error"
        value={`${data.error.toFixed(2)}${isSurprise ? ' SURPRISE' : ''}`}
        color={isSurprise ? 'var(--color-status-surprise)' : absError > 10 ? 'var(--color-status-alert)' : undefined}
      />
      <StageRow label="bias" value={data.bias.toFixed(3)} />
    </StageCard>
  );
}
