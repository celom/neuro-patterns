import { useTars } from '../pipeline/use-tars';
import { PersonalityControls } from './personality-controls';

export function Header() {
  const { state, resetSession } = useTars();

  const elapsed = Math.floor((Date.now() - state.sessionStart) / 1000);
  const mins = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const secs = String(elapsed % 60).padStart(2, '0');

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 16px',
        borderBottom: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span
          style={{
            fontSize: 14,
            fontWeight: 700,
            color: 'var(--color-tars-accent)',
            letterSpacing: '0.1em',
          }}
        >
          TARS MK.III
        </span>
        <span style={{ fontSize: 10, color: 'var(--color-text-dim)', textTransform: 'uppercase' }}>
          SESSION {mins}:{secs}
        </span>
        <span style={{ fontSize: 10, color: 'var(--color-text-dim)' }}>
          {state.messageCount} MSG
        </span>
        {state.phase !== 'idle' && (
          <span
            style={{
              fontSize: 10,
              color: 'var(--color-tars-active)',
              animation: 'tars-pulse 1s ease-in-out infinite',
              textTransform: 'uppercase',
            }}
          >
            {state.phase === 'pre-processing' ? 'ANALYZING' : state.phase === 'streaming' ? 'TRANSMITTING' : 'PROCESSING'}
          </span>
        )}
      </div>

      <PersonalityControls />

      <button
        onClick={resetSession}
        style={{
          fontSize: 10,
          padding: '4px 8px',
          background: 'var(--color-bg-card)',
          border: '1px solid var(--color-border)',
          color: 'var(--color-text-secondary)',
          cursor: 'pointer',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
        }}
      >
        RESET
      </button>
    </header>
  );
}
