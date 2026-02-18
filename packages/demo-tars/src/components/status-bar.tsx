import { useTars } from '../pipeline/use-tars';

export function StatusBar() {
  const { state } = useTars();
  const s = state.stageStates;

  const ivPre = state.innerVoicePreLatencyMs;
  const ivPost = state.innerVoicePostLatencyMs;

  const items = [
    { label: 'IV', value: ivPre ? `${ivPre}/${ivPost || '--'}ms` : '--' },
    { label: 'MEMORY', value: s ? `${s.memory.bufferSize}/${s.memory.bufferCapacity}` : '0/100' },
    { label: 'PRED ERR', value: s ? s.predictor.error.toFixed(2) : '0.00' },
    { label: 'DIVERGE', value: s ? s.observer.divergenceScore.toFixed(1) : '0.0' },
    { label: 'STANCE', value: s?.stance.currentStance ?? 'intentional' },
    { label: 'COHERENCE', value: s ? s.narrative.coherence.toFixed(2) : '1.00' },
  ];

  return (
    <div
      style={{
        display: 'flex',
        gap: 16,
        padding: '4px 16px',
        borderTop: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        fontSize: 9,
        flexShrink: 0,
      }}
    >
      {items.map(({ label, value }) => (
        <span key={label} style={{ color: 'var(--color-text-dim)' }}>
          <span style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</span>
          {' '}
          <span style={{ color: 'var(--color-text-secondary)', fontVariantNumeric: 'tabular-nums' }}>{value}</span>
        </span>
      ))}
    </div>
  );
}
