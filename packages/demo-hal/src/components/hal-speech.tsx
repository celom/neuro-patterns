import type { HalUtterance } from '../domain/types';

interface HalSpeechProps {
  utterances: HalUtterance[];
}

export function HalSpeech({ utterances }: HalSpeechProps) {
  const recent = utterances.slice(-8);

  return (
    <div className="flex flex-col gap-1">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        HAL Speech Log
      </h3>
      <div
        className="flex flex-col gap-0.5 overflow-y-auto max-h-[80px]"
        style={{ scrollBehavior: 'smooth' }}
      >
        {recent.length === 0 && (
          <span
            className="text-[9px] font-mono italic"
            style={{ color: 'var(--color-text-dim)' }}
          >
            Awaiting transmission...
          </span>
        )}
        {recent.map((u, i) => (
          <div
            key={i}
            className="flex gap-1.5 text-[9px] font-mono leading-snug"
          >
            <span
              className="shrink-0"
              style={{
                color:
                  u.target === 'internal'
                    ? 'var(--color-hal-dormant)'
                    : 'var(--color-text-dim)',
              }}
            >
              {u.target === 'internal' ? '[INT]' : `[${u.target.toUpperCase().slice(0, 4)}]`}
            </span>
            <span
              style={{
                color: u.truthful
                  ? 'var(--color-text-secondary)'
                  : 'var(--color-hal-eye)',
              }}
            >
              {u.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
