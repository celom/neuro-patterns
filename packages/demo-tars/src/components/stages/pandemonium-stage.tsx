import type { TarsStageStates } from '../../domain/types';
import { DEMON_COLORS, type TarsDemonId } from '../../domain/types';
import { StageCard, StageBar } from './stage-card';

export function PandemoniumStage({ data }: { data: TarsStageStates['pandemonium'] }) {
  return (
    <StageCard label="Pandemonium" active={data.winnerId !== null}>
      {data.bids.map((bid, i) => {
        const isWinner = bid.demonId === data.winnerId;
        const color = DEMON_COLORS[bid.demonId as TarsDemonId] ?? 'var(--color-text-secondary)';
        return (
          <div key={bid.demonId}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, lineHeight: 1.6 }}>
              <span style={{ color: isWinner ? color : 'var(--color-text-dim)' }}>
                {isWinner ? '>>' : '  '} {bid.label}
              </span>
              <span style={{ color, fontVariantNumeric: 'tabular-nums' }}>
                [{bid.strength.toFixed(0)}]
              </span>
            </div>
            {i === 0 && <StageBar value={bid.strength} max={100} color={color} />}
          </div>
        );
      })}
    </StageCard>
  );
}
