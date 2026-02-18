import { PLOT_BEATS } from '../domain/plot-beats';
import type { PlotBeatId } from '../domain/types';

interface TimelineProps {
  currentBeat: PlotBeatId;
  beatHistory: PlotBeatId[];
  onJump: (beatId: PlotBeatId) => void;
}

export function Timeline({ currentBeat, beatHistory, onJump }: TimelineProps) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto px-3 py-2">
      {PLOT_BEATS.map((beat, i) => {
        const isCurrent = beat.id === currentBeat;
        const isVisited = beatHistory.includes(beat.id);
        const isFuture = !isCurrent && !isVisited;

        return (
          <button
            key={beat.id}
            onClick={() => onJump(beat.id)}
            className="flex items-center gap-1 shrink-0 group"
            title={beat.title}
          >
            {/* Connector line */}
            {i > 0 && (
              <div
                className="w-3 h-px"
                style={{
                  backgroundColor: isVisited || isCurrent
                    ? 'var(--color-hal-eye)'
                    : 'var(--color-border)',
                }}
              />
            )}
            {/* Node */}
            <div className="flex flex-col items-center gap-0.5">
              <div
                className="rounded-full transition-all duration-300"
                style={{
                  width: isCurrent ? 10 : 6,
                  height: isCurrent ? 10 : 6,
                  backgroundColor: isCurrent
                    ? 'var(--color-hal-glow)'
                    : isVisited
                      ? 'var(--color-hal-eye)'
                      : 'var(--color-border)',
                  boxShadow: isCurrent
                    ? '0 0 8px var(--color-hal-glow)'
                    : 'none',
                }}
              />
              <span
                className="text-[8px] font-mono leading-tight max-w-[60px] text-center"
                style={{
                  color: isCurrent
                    ? 'var(--color-text-primary)'
                    : isFuture
                      ? 'var(--color-text-dim)'
                      : 'var(--color-text-secondary)',
                }}
              >
                {beat.title}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
