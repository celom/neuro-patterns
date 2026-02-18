import type { TarsStageStates } from '../../domain/types';
import { StageCard, StageBar } from './stage-card';

const CHANNEL_META: Array<{ key: string; label: string; color: string }> = [
  { key: 'dopamine', label: 'DA', color: 'var(--color-ch-da)' },
  { key: 'norepinephrine', label: 'NE', color: 'var(--color-ch-ne)' },
  { key: 'acetylcholine', label: 'ACh', color: 'var(--color-ch-ach)' },
  { key: 'serotonin', label: '5-HT', color: 'var(--color-ch-5ht)' },
];

export function DialStage({ data }: { data: TarsStageStates['dial'] }) {
  return (
    <StageCard label="Neuromodulatory Dial">
      {CHANNEL_META.map(({ key, label, color }) => {
        const ch = data.channels[key];
        if (!ch) return null;
        return (
          <div key={key}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, lineHeight: 1.6 }}>
              <span style={{ color }}>{label}</span>
              <span style={{ color: 'var(--color-text-dim)', fontVariantNumeric: 'tabular-nums' }}>
                {ch.effective.toFixed(2)}
              </span>
            </div>
            <StageBar value={Math.max(0, ch.effective)} max={1} color={color} />
          </div>
        );
      })}
    </StageCard>
  );
}
