import { useMemo } from 'react';
import type { TickTrace } from '@celom/cognitive-loop';
import type { ForagerState } from '../simulation/types';

interface BodyPanelProps {
  trace: TickTrace<ForagerState> | null;
  traceHistory: TickTrace<ForagerState>[];
}

interface GaugeProps {
  label: string;
  value: number;
  color: string;
  glowColor: string;
  threshold?: number;
}

function Gauge({ label, value, color, glowColor, threshold }: GaugeProps) {
  const pct = Math.max(0, Math.min(100, value * 100));
  const isAboveThreshold = threshold !== undefined && value > threshold;

  return (
    <div className="flex items-center gap-2.5">
      <span
        className="w-14 text-right text-[10px] uppercase tracking-wider"
        style={{
          color: isAboveThreshold ? color : '#4a6670',
          fontFamily: "'DM Mono', monospace",
          transition: 'color 0.3s ease',
        }}
      >
        {label}
      </span>
      <div className="relative h-3 flex-1 overflow-hidden rounded-sm" style={{ background: 'rgba(15, 23, 42, 0.8)' }}>
        {/* Threshold marker */}
        {threshold !== undefined && (
          <div
            className="absolute top-0 bottom-0 w-px"
            style={{
              left: `${threshold * 100}%`,
              background: color + '44',
            }}
          />
        )}

        {/* Fill bar */}
        <div
          className="absolute inset-y-0 left-0 rounded-sm"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${color}88 0%, ${color} 100%)`,
            transition: 'width 0.25s ease-out',
            boxShadow: isAboveThreshold
              ? `0 0 10px ${glowColor}88, inset 0 0 4px ${glowColor}44`
              : 'none',
          }}
        />

        {/* Pulsing overlay for high values */}
        {value > 0.7 && (
          <div
            className="absolute inset-y-0 left-0 rounded-sm"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, transparent 60%, ${color}44 100%)`,
              animation: 'pulse-bar 1.2s ease-in-out infinite',
            }}
          />
        )}
      </div>
      <span
        className="w-8 text-right text-[10px] tabular-nums"
        style={{
          color: isAboveThreshold ? color : '#64748b',
          fontFamily: "'DM Mono', monospace",
          transition: 'color 0.3s ease',
        }}
      >
        {value.toFixed(2)}
      </span>
    </div>
  );
}

const MODULATOR_CONFIG = [
  { key: 'dopamine' as const, label: 'DA', color: '#3b82f6', desc: 'exploration' },
  { key: 'norepinephrine' as const, label: 'NE', color: '#ef4444', desc: 'alertness' },
  { key: 'acetylcholine' as const, label: 'ACh', color: '#eab308', desc: 'attention' },
  { key: 'serotonin' as const, label: '5-HT', color: '#22c55e', desc: 'inhibition' },
];

export function BodyPanel({ trace, traceHistory }: BodyPanelProps) {
  const percept = trace?.percept;
  const modulators = trace?.modulatorState;

  // Compute appraisal radar data
  const appraisal = trace?.appraisal;

  // Mini sparkline for each modulator from history
  const modulatorHistory = useMemo(() => {
    const history: Record<string, number[]> = {};
    for (const mod of MODULATOR_CONFIG) {
      history[mod.key] = traceHistory.slice(-30).map((t) => {
        const state = t.modulatorState?.[mod.key];
        return state?.effective ?? 0.5;
      });
    }
    return history;
  }, [traceHistory]);

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden p-3">
      <div className="mb-3">
        <span
          className="text-[10px] uppercase tracking-[0.2em] font-medium"
          style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
        >
          Body + Modulators
        </span>
      </div>

      {/* Homeostatic Gauges */}
      <div className="mb-4 space-y-2">
        <Gauge
          label="Energy"
          value={percept?.energy ?? 0.5}
          color="#3b82f6"
          glowColor="#60a5fa"
          threshold={0.3}
        />
        <Gauge
          label="Arousal"
          value={percept?.arousal ?? 0}
          color="#f59e0b"
          glowColor="#fbbf24"
          threshold={0.6}
        />
        <Gauge
          label="Stress"
          value={percept?.stress ?? 0}
          color="#ef4444"
          glowColor="#f87171"
          threshold={0.5}
        />
      </div>

      {/* Divider */}
      <div
        className="mb-3 h-px"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(100,200,255,0.1) 50%, transparent 100%)',
        }}
      />

      {/* Appraisal mini-radar */}
      {appraisal && (
        <div className="mb-3 flex items-center gap-3">
          <span
            className="text-[9px] uppercase tracking-wider"
            style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
          >
            Appraisal
          </span>
          <div className="flex gap-1.5">
            {(['valence', 'arousal', 'novelty', 'goal-relevance', 'conflict'] as const).map((dim) => {
              const drives = appraisal.drives ?? [];
              // Get dimension value from drives or salience
              const driveVal = drives.find(
                (d) => d.source === dim,
              )?.magnitude;
              const val = driveVal ?? appraisal.salience * 0.5;

              return (
                <div
                  key={dim}
                  className="flex flex-col items-center"
                  title={dim}
                >
                  <div
                    className="h-4 w-1 rounded-full overflow-hidden"
                    style={{ background: 'rgba(15, 23, 42, 0.8)' }}
                  >
                    <div
                      className="w-full rounded-full"
                      style={{
                        height: `${Math.min(100, Math.abs(val) * 100)}%`,
                        marginTop: 'auto',
                        background: '#f59e0b',
                        transition: 'height 0.25s ease',
                      }}
                    />
                  </div>
                  <span
                    className="mt-0.5 text-[7px]"
                    style={{
                      color: '#4a5568',
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {dim.slice(0, 3).toUpperCase()}
                  </span>
                </div>
              );
            })}
          </div>
          <span
            className="ml-auto text-[9px] tabular-nums"
            style={{
              color: '#f59e0b',
              fontFamily: "'DM Mono', monospace",
            }}
          >
            sal: {appraisal.salience.toFixed(2)}
          </span>
        </div>
      )}

      {/* Neuromodulator Channels */}
      <div className="mb-1">
        <span
          className="text-[9px] uppercase tracking-wider"
          style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
        >
          Neuromodulators
        </span>
      </div>
      <div className="flex-1 space-y-2">
        {MODULATOR_CONFIG.map((mod) => {
          const state = modulators?.[mod.key];
          const tonic = state?.tonic ?? 0.5;
          const phasic = state?.phasic ?? 0;
          const effective = state?.effective ?? 0.5;
          const history = modulatorHistory[mod.key] ?? [];

          return (
            <div key={mod.key}>
              <div className="mb-0.5 flex items-center gap-2">
                <span
                  className="w-8 text-[10px] font-medium"
                  style={{
                    color: mod.color,
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {mod.label}
                </span>
                <span
                  className="text-[8px]"
                  style={{
                    color: '#4a5568',
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {mod.desc}
                </span>
                <span
                  className="ml-auto text-[9px] tabular-nums"
                  style={{
                    color: '#64748b',
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {effective.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <div
                  className="relative h-2 flex-1 overflow-hidden rounded-sm"
                  style={{ background: 'rgba(15, 23, 42, 0.8)' }}
                >
                  {/* Tonic (solid fill) */}
                  <div
                    className="absolute inset-y-0 left-0 rounded-sm"
                    style={{
                      width: `${Math.min(100, tonic * 100)}%`,
                      background: mod.color + '88',
                      transition: 'width 0.3s ease',
                    }}
                  />
                  {/* Phasic (bright overlay) */}
                  {phasic > 0.01 && (
                    <div
                      className="absolute inset-y-0 rounded-sm"
                      style={{
                        left: `${Math.min(100, tonic * 100)}%`,
                        width: `${Math.min(100 - tonic * 100, phasic * 100)}%`,
                        background: mod.color,
                        animation: 'pulse-bar 0.6s ease-in-out infinite',
                        transition: 'width 0.2s ease',
                      }}
                    />
                  )}
                </div>
                {/* Mini sparkline */}
                {history.length > 2 && (
                  <svg width="40" height="12" className="shrink-0">
                    <polyline
                      fill="none"
                      stroke={mod.color + '66'}
                      strokeWidth="1"
                      points={history
                        .map(
                          (v, i) =>
                            `${(i / (history.length - 1)) * 38 + 1},${11 - v * 10}`,
                        )
                        .join(' ')}
                    />
                  </svg>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes pulse-bar {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
