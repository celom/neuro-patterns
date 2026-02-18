import type { SystemReading } from '../domain/types';

interface ShipDashboardProps {
  systems: SystemReading[];
}

const STATUS_COLORS: Record<string, string> = {
  nominal: 'var(--color-sys-nominal)',
  warning: 'var(--color-sys-warning)',
  critical: 'var(--color-sys-critical)',
  offline: 'var(--color-sys-offline)',
};

export function ShipDashboard({ systems }: ShipDashboardProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Ship Systems
      </h3>
      {systems.map((sys) => {
        const pct = Math.max(0, Math.min(100, (sys.actual / sys.nominal) * 100));
        const color = STATUS_COLORS[sys.status] ?? STATUS_COLORS['nominal'];

        return (
          <div key={sys.systemId} className="flex flex-col gap-0.5">
            <div className="flex justify-between items-baseline">
              <span
                className="text-[9px] font-mono truncate"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {sys.label}
              </span>
              <span
                className="text-[9px] font-mono tabular-nums"
                style={{ color }}
              >
                {Math.round(pct)}%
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
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
