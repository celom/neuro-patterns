import { useState } from 'react';
import { useTars } from '../pipeline/use-tars';

export function PromptInspector() {
  const { state } = useTars();
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        borderTop: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        flexShrink: 0,
      }}
    >
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          width: '100%',
          padding: '4px 16px',
          background: 'none',
          border: 'none',
          color: 'var(--color-text-dim)',
          fontSize: 9,
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          cursor: 'pointer',
          textAlign: 'left',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontFamily: 'inherit',
        }}
      >
        <span>System Prompt Inspector</span>
        <span>{expanded ? '▼' : '▲'}</span>
      </button>

      {expanded && (
        <div
          style={{
            padding: '8px 16px',
            maxHeight: 200,
            overflowY: 'auto',
            borderTop: '1px solid var(--color-border)',
          }}
        >
          {state.lastSystemPrompt ? (
            <pre
              style={{
                fontSize: 10,
                color: 'var(--color-text-secondary)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                margin: 0,
                lineHeight: 1.5,
                fontFamily: 'inherit',
              }}
            >
              {state.lastSystemPrompt}
            </pre>
          ) : (
            <span style={{ fontSize: 10, color: 'var(--color-text-dim)' }}>
              No prompt sent yet. Send a message to see the system prompt.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
