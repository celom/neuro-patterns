import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import type { SensorReading, Interpretation } from '../../domain/types';

interface Props {
  trace: TickTrace<SensorReading> | null;
}

const LABELS: Interpretation[] = ['normal', 'spike', 'drift', 'fault'];

const INTERP_STYLE: Record<Interpretation, { color: string; led: string; label: string }> = {
  normal: { color: 'var(--phosphor)', led: 'led-green', label: 'NOMINAL' },
  spike: { color: 'var(--danger)', led: 'led-red', label: 'SPIKE' },
  drift: { color: 'var(--amber)', led: 'led-amber', label: 'DRIFT' },
  fault: { color: 'var(--fault)', led: 'led-purple', label: 'FAULT' },
};

const CHANNELS = [
  { key: 'dopamine' as const, label: 'DA', abbr: 'Dopamine', color: 'var(--teal)' },
  { key: 'norepinephrine' as const, label: 'NE', abbr: 'Norepineph.', color: 'var(--danger)' },
  { key: 'acetylcholine' as const, label: 'ACh', abbr: 'Acetylchol.', color: 'var(--amber)' },
  { key: 'serotonin' as const, label: '5HT', abbr: 'Serotonin', color: 'var(--phosphor)' },
];

function ArcGauge({ value, color, size = 44 }: { value: number; color: string; size?: number }) {
  const r = (size - 6) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = Math.PI * r; // half circle
  const offset = circumference * (1 - Math.max(0, Math.min(1, value)));

  return (
    <svg width={size} height={size / 2 + 4} viewBox={`0 0 ${size} ${size / 2 + 4}`}>
      {/* Background arc */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke="var(--text-faint)"
        strokeWidth={3}
        strokeLinecap="round"
      />
      {/* Value arc */}
      <path
        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
        fill="none"
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={`${circumference}`}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 0.3s ease-out', filter: `drop-shadow(0 0 3px ${color})` }}
      />
    </svg>
  );
}

export function CognitiveState({ trace }: Props) {
  const selected = trace?.competitionTrace?.selected;
  let winnerIdx = 0;
  if (selected && selected.length > 0) {
    const allBids = trace?.competitionTrace?.rawBids ?? [];
    winnerIdx = allBids.findIndex((b) => b === selected[0]);
    if (winnerIdx < 0) winnerIdx = 0;
  }
  const interpretation = LABELS[winnerIdx] ?? 'normal';
  const confidence = selected?.[0]?.strength ?? 0;
  const style = INTERP_STYLE[interpretation];
  const modState = trace?.modulatorState;
  const counterfactuals = trace?.counterfactuals ?? [];
  const topCf = counterfactuals.length > 0 ? counterfactuals[0] : null;

  return (
    <div className="h-full flex flex-col p-4 gap-5">
      {/* ─── Interpretation ─── */}
      <div>
        <div className="label mb-2">Interpretation</div>
        <div
          className="flex items-center gap-2.5 px-3 py-2 rounded animate-fade-in"
          style={{
            background: `color-mix(in srgb, ${style.color} 6%, transparent)`,
            border: `1px solid color-mix(in srgb, ${style.color} 20%, transparent)`,
          }}
          key={interpretation}
        >
          <div className={`led ${style.led}`} />
          <span className="font-display font-bold text-sm tracking-wider" style={{ color: style.color }}>
            {style.label}
          </span>
        </div>
      </div>

      {/* ─── Confidence Arc ─── */}
      <div>
        <div className="label mb-1">Confidence</div>
        <div className="flex items-end gap-3">
          <ArcGauge value={confidence} color={style.color} size={56} />
          <span className="font-data text-lg" style={{ color: style.color, lineHeight: 1 }}>
            {(confidence * 100).toFixed(0)}
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>%</span>
          </span>
        </div>
      </div>

      {/* ─── Percept ─── */}
      {trace && (
        <div>
          <div className="label mb-1">Current Reading</div>
          <span className="font-data text-lg" style={{ color: 'var(--phosphor)' }}>
            {Number.isNaN(trace.percept.value)
              ? 'NaN'
              : trace.percept.value.toFixed(2)}
          </span>
        </div>
      )}

      {/* ─── Divider ─── */}
      <div className="h-px" style={{ background: 'var(--border-dim)' }} />

      {/* ─── Modulator Channels ─── */}
      <div>
        <div className="label mb-3">Neuromodulators</div>
        <div className="space-y-2.5">
          {CHANNELS.map(({ key, label, color }) => {
            const s = modState?.[key];
            const eff = s?.effective ?? 0.5;
            const pct = Math.max(0, Math.min(100, eff * 100));

            return (
              <div key={key} className="flex items-center gap-2">
                <span className="font-data text-[10px] w-5" style={{ color: 'var(--text-dim)' }}>
                  {label}
                </span>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--text-faint)' }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      background: color,
                      boxShadow: `0 0 6px ${color}`,
                      transition: 'width 0.2s ease-out',
                    }}
                  />
                </div>
                <span className="font-data text-[10px] w-7 text-right" style={{ color: 'var(--text-dim)' }}>
                  {eff.toFixed(2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── Divider ─── */}
      <div className="h-px" style={{ background: 'var(--border-dim)' }} />

      {/* ─── Stance ─── */}
      <div>
        <div className="label mb-1">Stance Level</div>
        <span className="font-data text-xs" style={{ color: 'var(--teal)' }}>
          {trace ? 'DESIGN' : '---'}
        </span>
      </div>

      {/* ─── Counterfactual ─── */}
      <div className="mt-auto">
        <div className="label mb-1">Counterfactual</div>
        {topCf ? (
          <p className="font-data text-[10px] leading-relaxed" style={{ color: 'var(--text-dim)' }}>
            if value={topCf.scenario.hypothetical.value.toFixed(1)} then{' '}
            <span style={{ color: 'var(--amber)' }}>{topCf.simulatedOutcome.value.toFixed(1)}</span>{' '}
            <span style={{ color: 'var(--text-faint)' }}>
              (delta={topCf.contrastiveValue.toFixed(2)})
            </span>
          </p>
        ) : (
          <p className="font-data text-[10px]" style={{ color: 'var(--text-faint)' }}>
            no scenarios
          </p>
        )}
      </div>
    </div>
  );
}
