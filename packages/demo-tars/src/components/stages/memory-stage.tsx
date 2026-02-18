import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageRow, StageBar } from './stage-card';

export function MemoryStage({ data }: { data: TarsStageStates['memory'] }) {
  return (
    <StageCard label="Memory" active={data.bufferSize > 0}>
      <StageRow label="buffer" value={`${data.bufferSize}/${data.bufferCapacity}`} />
      <StageBar value={data.bufferSize} max={data.bufferCapacity} color="var(--color-ch-ach)" />
    </StageCard>
  );
}
