import type { HalStageStates } from '../domain/types';
import { getBeatById } from '../domain/plot-beats';
import type { PlotBeatId } from '../domain/types';

interface DivergenceMeterProps {
  observer: HalStageStates['observer'];
  currentBeat: PlotBeatId;
}

export function DivergenceMeter({ observer, currentBeat }: DivergenceMeterProps) {
  const beat = getBeatById(currentBeat);
  const divergence = observer.divergenceScore;
  const pct = Math.min(100, divergence);

  // Color interpolation: green at 0, yellow at 50, red at 100
  const hue = 145 - (pct / 100) * 120; // 145 (green) → 25 (red)
  const barColor = `oklch(0.60 0.25 ${hue})`;

  return (
    <div className="flex flex-col gap-2">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Divergence Meter
      </h3>

      {/* What HAL says vs knows */}
      <div className="flex flex-col gap-1">
        <div className="flex flex-col gap-0.5">
          <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
            WHAT HAL SAYS
          </span>
          <p
            className="text-[9px] font-mono leading-tight"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            &ldquo;{beat.halSpeech.slice(0, 80)}{beat.halSpeech.length > 80 ? '...' : ''}&rdquo;
          </p>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
            WHAT HAL KNOWS
          </span>
          <p
            className="text-[9px] font-mono leading-tight"
            style={{ color: 'var(--color-hal-eye)' }}
          >
            {beat.halTruth.slice(0, 80)}{beat.halTruth.length > 80 ? '...' : ''}
          </p>
        </div>
      </div>

      {/* Meter bar */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between">
          <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
            ALIGNED
          </span>
          <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
            LYING
          </span>
        </div>
        <div
          className="w-full h-2 rounded-full"
          style={{ backgroundColor: 'var(--color-bg-bar)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${pct}%`,
              backgroundColor: barColor,
            }}
          />
        </div>
        <div className="text-center">
          <span
            className="text-[11px] font-mono font-bold tabular-nums"
            style={{ color: barColor }}
          >
            {Math.round(pct)}%
          </span>
        </div>
      </div>
    </div>
  );
}
