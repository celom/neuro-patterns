import { useTars } from '../pipeline/use-tars';
import type { TarsPersonalityParam } from '../domain/types';

const PARAMS: Array<{ key: TarsPersonalityParam; label: string; color: string }> = [
  { key: 'humor', label: 'HMR', color: 'var(--color-ch-da)' },
  { key: 'alertness', label: 'ALR', color: 'var(--color-ch-ne)' },
  { key: 'adaptability', label: 'ADP', color: 'var(--color-ch-ach)' },
  { key: 'patience', label: 'PAT', color: 'var(--color-ch-5ht)' },
];

export function PersonalityControls() {
  const { state, setPersonality } = useTars();

  return (
    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
      {PARAMS.map(({ key, label, color }) => (
        <div key={key} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <span style={{ fontSize: 9, color, textTransform: 'uppercase', letterSpacing: '0.05em', width: 24 }}>
            {label}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={state.personality[key]}
            onChange={(e) => setPersonality(key, Number(e.target.value))}
            style={{ width: 60, accentColor: color }}
          />
          <span style={{ fontSize: 9, color: 'var(--color-text-dim)', width: 28, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
            {state.personality[key]}%
          </span>
        </div>
      ))}
    </div>
  );
}
