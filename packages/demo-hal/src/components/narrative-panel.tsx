import type { HalStageStates } from '../domain/types';

interface NarrativePanelProps {
  narrative: HalStageStates['narrative'];
}

export function NarrativePanel({ narrative }: NarrativePanelProps) {
  const coherencePct = Math.round(narrative.coherence * 100);
  const coherenceHue = narrative.coherence * 120; // 0 = red, 120 = green

  return (
    <div className="flex flex-col gap-1.5">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Narrative Self-Model
      </h3>
      <p
        className="text-[9px] font-mono leading-snug"
        style={{
          color: 'var(--color-text-secondary)',
          opacity: 0.5 + narrative.coherence * 0.5,
          // Text gets "glitchy" at low coherence
          letterSpacing: narrative.coherence < 0.3 ? '0.05em' : 'normal',
        }}
      >
        &ldquo;{narrative.selfModel}&rdquo;
      </p>
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between items-baseline">
          <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
            COHERENCE
          </span>
          <span
            className="text-[9px] font-mono tabular-nums"
            style={{ color: `oklch(0.60 0.20 ${coherenceHue})` }}
          >
            {coherencePct}%
          </span>
        </div>
        <div
          className="w-full h-1 rounded-full"
          style={{ backgroundColor: 'var(--color-bg-bar)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${coherencePct}%`,
              backgroundColor: `oklch(0.60 0.20 ${coherenceHue})`,
            }}
          />
        </div>
      </div>
      <div className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
        Episodes: {narrative.episodeCount}
      </div>
    </div>
  );
}
