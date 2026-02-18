import type { HalStageStates } from '../domain/types';
import { DEMON_COLORS } from '../domain/types';

interface InnerMonologueProps {
  pandemonium: HalStageStates['pandemonium'];
  workspace: HalStageStates['workspace'];
}

export function InnerMonologue({ pandemonium, workspace }: InnerMonologueProps) {
  const maxStrength = Math.max(1, ...pandemonium.bids.map((b) => b.strength));

  return (
    <div className="flex flex-col gap-1.5">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Inner Monologue
      </h3>
      {pandemonium.bids.map((bid) => {
        const pct = (bid.strength / maxStrength) * 100;
        const isWinner = bid.demonId === pandemonium.winnerId;
        const color = DEMON_COLORS[bid.demonId];

        return (
          <div key={bid.demonId} className="flex flex-col gap-0.5">
            <div className="flex justify-between items-baseline">
              <span
                className="text-[9px] font-mono"
                style={{
                  color: isWinner ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                }}
              >
                {bid.label}
                {isWinner && (
                  <span
                    className="ml-1 text-[7px]"
                    style={{ color: 'var(--color-hal-glow)' }}
                  >
                    WIN
                  </span>
                )}
              </span>
              <span
                className="text-[8px] font-mono tabular-nums"
                style={{ color: 'var(--color-text-dim)' }}
              >
                {Math.round(bid.strength)}
              </span>
            </div>
            <div
              className="w-full h-1 rounded-full"
              style={{ backgroundColor: 'var(--color-bg-bar)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: color,
                  opacity: isWinner ? 1 : 0.6,
                }}
              />
            </div>
          </div>
        );
      })}
      {/* Workspace focus */}
      <div
        className="mt-1 pt-1"
        style={{ borderTop: '1px solid var(--color-border)' }}
      >
        <span
          className="text-[8px] font-mono uppercase"
          style={{ color: 'var(--color-text-dim)' }}
        >
          Focus:{' '}
        </span>
        <span
          className="text-[9px] font-mono"
          style={{ color: 'var(--color-text-primary)' }}
        >
          {workspace.currentFocus ?? '—'}
        </span>
        <span
          className="text-[8px] font-mono ml-2"
          style={{ color: 'var(--color-text-dim)' }}
        >
          sal: {workspace.focusSalience.toFixed(0)}
        </span>
      </div>
    </div>
  );
}
