import { useState, useRef, useEffect } from 'react';
import { useTars } from '../pipeline/use-tars';

export function ChatInput() {
  const { state, sendMessage } = useTars();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const sending = state.phase !== 'idle';

  useEffect(() => {
    if (!sending) {
      inputRef.current?.focus();
    }
  }, [sending]);

  const handleSubmit = () => {
    if (sending || !text.trim()) return;
    sendMessage(text);
    setText('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        padding: '8px 12px',
        borderTop: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
      }}
    >
      <textarea
        ref={inputRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={sending ? 'TARS is responding...' : 'Type message...'}
        disabled={sending}
        rows={1}
        style={{
          flex: 1,
          background: 'var(--color-bg-input)',
          border: '1px solid var(--color-border)',
          color: 'var(--color-text-primary)',
          fontFamily: 'inherit',
          fontSize: 13,
          padding: '8px 12px',
          resize: 'none',
          outline: 'none',
          opacity: sending ? 0.5 : 1,
        }}
      />
      <button
        onClick={handleSubmit}
        disabled={sending || !text.trim()}
        style={{
          padding: '8px 16px',
          background: sending ? 'var(--color-bg-card)' : 'var(--color-tars-accent)',
          border: 'none',
          color: sending ? 'var(--color-text-dim)' : 'var(--color-bg-primary)',
          fontFamily: 'inherit',
          fontSize: 11,
          fontWeight: 700,
          cursor: sending ? 'default' : 'pointer',
          letterSpacing: '0.05em',
        }}
      >
        {sending ? '...' : '>>'}
      </button>
    </div>
  );
}
