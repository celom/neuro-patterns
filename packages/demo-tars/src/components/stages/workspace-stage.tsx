import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow } from './stage-card';

export function WorkspaceStage({ data }: { data: TarsStageStates['workspace'] }) {
  return (
    <StageCard label="Workspace" active={data.currentFocus !== null}>
      <StageRow label="focus" value={data.currentFocus ?? 'none'} color={data.currentFocus ? 'var(--color-tars-active)' : undefined} />
      <StageRow label="salience" value={data.focusSalience.toFixed(1)} />
      <StageRow label="subscribers" value={String(data.subscriberCount)} />
    </StageCard>
  );
}
