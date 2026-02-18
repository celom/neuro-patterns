import type { ChatMessage } from '../domain/types';

interface MessageBubbleProps {
  message: ChatMessage;
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === 'user';

  return (
    <div
      style={{
        padding: '8px 12px',
        marginBottom: 8,
        borderLeft: isUser
          ? '2px solid var(--color-text-dim)'
          : '2px solid var(--color-tars-accent)',
      }}
    >
      <div
        style={{
          fontSize: 9,
          color: isUser ? 'var(--color-text-dim)' : 'var(--color-tars-accent)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom: 4,
        }}
      >
        {isUser ? '> OPERATOR' : 'TARS'}
      </div>
      <div
        style={{
          fontSize: 13,
          lineHeight: 1.6,
          color: isUser ? 'var(--color-text-secondary)' : 'var(--color-text-primary)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {message.content}
      </div>
    </div>
  );
}

// Streaming bubble for in-progress TARS response
export function StreamingBubble({ content }: { content: string }) {
  return (
    <div
      style={{
        padding: '8px 12px',
        marginBottom: 8,
        borderLeft: '2px solid var(--color-tars-active)',
      }}
    >
      <div
        style={{
          fontSize: 9,
          color: 'var(--color-tars-active)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom: 4,
        }}
      >
        TARS
      </div>
      <div
        style={{
          fontSize: 13,
          lineHeight: 1.6,
          color: 'var(--color-text-primary)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {content}
        <span
          style={{
            display: 'inline-block',
            width: 6,
            height: 14,
            background: 'var(--color-tars-active)',
            marginLeft: 2,
            verticalAlign: 'text-bottom',
            animation: 'tars-cursor 0.8s step-end infinite',
          }}
        />
      </div>
    </div>
  );
}
