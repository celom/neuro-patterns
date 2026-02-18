import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow } from './stage-card';

export function StanceStage({ data }: { data: TarsStageStates['stance'] }) {
  const stanceColor =
    data.currentStance === 'intentional'
      ? 'var(--color-status-nominal)'
      : data.currentStance === 'design'
        ? 'var(--color-status-alert)'
        : 'var(--color-status-error)';

  return (
    <StageCard label="Intentional Stance" active={data.currentStance !== 'intentional'}>
      <StageRow label="stance" value={data.currentStance} color={stanceColor} />
      <StageRow label="user belief" value={data.userModel.belief.toFixed(0)} />
      <StageRow label="user desire" value={data.userModel.desire.toFixed(0)} />
    </StageCard>
  );
}
