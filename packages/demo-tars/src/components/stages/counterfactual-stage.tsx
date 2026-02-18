import type { TarsStageStates } from '../../domain/types';
import { StageCard } from './stage-card';

export function CounterfactualStage({ data }: { data: TarsStageStates['counterfactual'] }) {
  return (
    <StageCard label="Counterfactuals" active={data.scenarios.length > 0}>
      {data.scenarios.length === 0 ? (
        <div style={{ fontSize: 9, color: 'var(--color-text-dim)' }}>No scenarios generated yet</div>
      ) : (
        data.scenarios.map((s, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, lineHeight: 1.8 }}>
            <span style={{ color: 'var(--color-text-dim)' }}>{s.description}</span>
            <span
              style={{
                color: s.contrastiveValue > 0 ? 'var(--color-status-nominal)' : 'var(--color-status-error)',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {s.contrastiveValue > 0 ? '+' : ''}{s.contrastiveValue.toFixed(1)}
            </span>
          </div>
        ))
      )}
    </StageCard>
  );
}
