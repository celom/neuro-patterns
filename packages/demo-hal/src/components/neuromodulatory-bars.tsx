const CHANNEL_CONFIG = [
  { key: 'dopamine', label: 'DA', sublabel: 'Motivation', colorVar: '--color-ch-da' },
  { key: 'norepinephrine', label: 'NE', sublabel: 'Paranoia', colorVar: '--color-ch-ne' },
  { key: 'acetylcholine', label: 'ACh', sublabel: 'Attention', colorVar: '--color-ch-ach' },
  { key: 'serotonin', label: '5-HT', sublabel: 'Patience', colorVar: '--color-ch-5ht' },
] as const;

interface NeuromodulatoryBarsProps {
  channels: Record<string, { tonic: number; phasic: number; effective: number }>;
}

export function NeuromodulatoryBars({ channels }: NeuromodulatoryBarsProps) {
  return (
    <div className="flex gap-3 justify-center px-4 py-2">
      {CHANNEL_CONFIG.map((ch) => {
        const data = channels[ch.key];
        const effective = data?.effective ?? 0.5;
        const pct = Math.round(effective * 100);

        return (
          <div key={ch.key} className="flex flex-col items-center gap-1 min-w-[50px]">
            <span className="text-[9px] font-mono" style={{ color: `var(${ch.colorVar})` }}>
              {ch.label}
            </span>
            <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: 'var(--color-bg-bar)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${pct}%`,
                  backgroundColor: `var(${ch.colorVar})`,
                }}
              />
            </div>
            <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
              {ch.sublabel}
            </span>
          </div>
        );
      })}
    </div>
  );
}
