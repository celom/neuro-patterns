import { useRef, useEffect } from 'react';
import { useTars } from '../pipeline/use-tars';
import { MessageBubble, StreamingBubble } from './message-bubble';
import { ChatInput } from './chat-input';

export function ChatPanel() {
  const { state } = useTars();
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages or streaming content
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [state.messages, state.streamingContent]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minWidth: 0,
      }}
    >
      {/* Messages area */}
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px 12px',
        }}
      >
        {state.messages.length === 0 && !state.streamingContent && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              gap: 12,
            }}
          >
            <div
              style={{
                fontSize: 32,
                fontWeight: 700,
                color: 'var(--color-tars-accent)',
                letterSpacing: '0.2em',
              }}
            >
              TARS
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--color-text-dim)',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                textAlign: 'center',
                maxWidth: 300,
                lineHeight: 1.8,
              }}
            >
              Cognitive Architecture Monitor Active
              <br />
              Humor setting: {state.personality.humor}%
              <br />
              All systems nominal
            </div>
          </div>
        )}

        {state.messages.map((msg) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {state.streamingContent && (
          <StreamingBubble content={state.streamingContent} />
        )}

        {state.phase === 'pre-processing' && (
          <div
            style={{
              padding: '8px 12px',
              fontSize: 10,
              color: 'var(--color-tars-dim)',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              animation: 'tars-pulse 1s ease-in-out infinite',
            }}
          >
            Cognitive pipeline processing...
          </div>
        )}

        {state.error && (
          <div
            style={{
              padding: '8px 12px',
              fontSize: 11,
              color: 'var(--color-status-error)',
              borderLeft: '2px solid var(--color-status-error)',
              marginBottom: 8,
            }}
          >
            ERROR: {state.error}
          </div>
        )}
      </div>

      {/* Input area */}
      <ChatInput />
    </div>
  );
}
