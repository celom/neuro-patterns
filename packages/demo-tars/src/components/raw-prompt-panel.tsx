import { useRef, useEffect } from 'react';
import { useTars } from '../pipeline/use-tars';

const preStyle: React.CSSProperties = {
  fontSize: 10,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-word',
  margin: 0,
  lineHeight: 1.5,
  fontFamily: 'inherit',
};

const labelStyle: React.CSSProperties = {
  fontSize: 9,
  fontWeight: 700,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  marginBottom: 2,
};

export function RawPromptPanel() {
  const { state } = useTars();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state.lastApiMessages]);

  if (!state.lastApiMessages) {
    return (
      <div style={{ fontSize: 10, color: 'var(--color-text-dim)', textAlign: 'center', paddingTop: 40 }}>
        No API call yet. Send a message to see the ongoing prompt.
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      style={{
        flex: 1,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      {state.lastApiMessages.map((msg, i) => {
        const isUser = msg.role === 'user';
        return (
          <div
            key={i}
            style={{
              padding: '6px 8px',
              background: 'var(--color-bg-card)',
              borderRadius: 4,
              borderLeft: `2px solid ${isUser ? 'var(--color-text-secondary)' : 'var(--color-tars-accent)'}`,
            }}
          >
            <div
              style={{
                ...labelStyle,
                color: isUser ? 'var(--color-text-secondary)' : 'var(--color-tars-accent)',
              }}
            >
              {isUser ? 'USER' : 'ASSISTANT'}
            </div>
            <pre
              style={{
                ...preStyle,
                color: isUser ? 'var(--color-text-secondary)' : 'var(--color-tars-accent)',
              }}
            >
              {msg.content}
            </pre>
          </div>
        );
      })}
    </div>
  );
}
