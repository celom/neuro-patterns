import { useEffect, useMemo, useRef } from 'react';
import type { TickTrace } from '@celom/cognitive-loop';
import type { ForagerState } from '../simulation/types';

interface NarrativePanelProps {
  trace: TickTrace<ForagerState> | null;
  traceHistory: TickTrace<ForagerState>[];
}

interface NarrativeEntry {
  tick: number;
  text: string;
  isDivergent: boolean;
}

function generateNarrative(trace: TickTrace<ForagerState>): NarrativeEntry {
  const state = trace.percept;
  const action = (trace.action as ForagerState).lastAction;
  const hasDivergence = trace.divergences.length > 0;

  // Generate a press-secretary style rationalization
  const nearestFood = state.visibleCells
    .filter((c) => c.type === 'nutrient')
    .sort((a, b) => a.distance - b.distance)[0];
  const nearestThreat = state.visibleCells
    .filter((c) => c.type === 'toxin')
    .sort((a, b) => a.distance - b.distance)[0];

  let text: string;
  switch (action) {
    case 'move-forward':
      if (nearestFood) {
        text = `Moving toward detected nutrient at distance ${nearestFood.distance.toFixed(1)}.`;
      } else {
        text = `Exploring unknown territory. Energy at ${(state.energy * 100).toFixed(0)}%.`;
      }
      break;
    case 'flee':
      text = nearestThreat
        ? `Evading threat at distance ${nearestThreat.distance.toFixed(1)}. Stress elevated.`
        : `Retreating from perceived danger. Arousal: ${(state.arousal * 100).toFixed(0)}%.`;
      break;
    case 'eat':
      text = `Consuming resource. Energy recovery in progress.`;
      break;
    case 'turn-left':
    case 'turn-right':
      text = `Reorienting to scan environment. ${state.visibleCells.length} objects in visual field.`;
      break;
    case 'wait':
      text = `Holding position. Conserving energy at ${(state.energy * 100).toFixed(0)}%.`;
      break;
    default:
      text = `Executing ${action}. State: nominal.`;
  }

  return {
    tick: trace.tickNumber,
    text,
    isDivergent: hasDivergence,
  };
}

function ConfidenceBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span
        className="text-[9px] uppercase tracking-wider"
        style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
      >
        Confidence
      </span>
      <div
        className="relative h-1.5 flex-1 overflow-hidden rounded-full"
        style={{ background: 'rgba(15, 23, 42, 0.8)' }}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{
            width: `${value * 100}%`,
            background:
              value > 0.6
                ? '#22c55e'
                : value > 0.3
                  ? '#f59e0b'
                  : '#ef4444',
            transition: 'width 0.3s ease, background 0.3s ease',
            boxShadow:
              value < 0.3
                ? '0 0 6px rgba(239, 68, 68, 0.4)'
                : 'none',
          }}
        />
      </div>
      <span
        className="w-8 text-right text-[9px] tabular-nums"
        style={{ color: '#64748b', fontFamily: "'DM Mono', monospace" }}
      >
        {(value * 100).toFixed(0)}%
      </span>
    </div>
  );
}

function PredictionErrorSparkline({
  history,
}: {
  history: TickTrace<ForagerState>[];
}) {
  const errors = history.slice(-40).map((t) => {
    const pe = (t.percept as ForagerState).predictionError ?? 0;
    return Math.min(1, Math.abs(pe));
  });

  if (errors.length < 2) return null;

  const w = 180;
  const h = 24;
  const points = errors
    .map((v, i) => `${(i / (errors.length - 1)) * (w - 2) + 1},${h - 1 - v * (h - 2)}`)
    .join(' ');

  return (
    <div className="flex items-center gap-2">
      <span
        className="text-[9px] uppercase tracking-wider"
        style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
      >
        Pred. Error
      </span>
      <svg width={w} height={h} className="flex-1">
        {/* Zero line */}
        <line
          x1={0}
          y1={h - 1}
          x2={w}
          y2={h - 1}
          stroke="rgba(100, 200, 255, 0.06)"
          strokeWidth="0.5"
        />
        <polyline
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1"
          strokeLinejoin="round"
          points={points}
          style={{ filter: 'drop-shadow(0 0 2px rgba(245, 158, 11, 0.3))' }}
        />
      </svg>
    </div>
  );
}

export function NarrativePanel({ trace, traceHistory }: NarrativePanelProps) {
  const logRef = useRef<HTMLDivElement>(null);

  const narrativeLog = useMemo(() => {
    return traceHistory.slice(-20).map((t) => generateNarrative(t));
  }, [traceHistory]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [narrativeLog]);

  const percept = trace?.percept as ForagerState | undefined;
  const theory = percept?.activeTheory;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden p-3">
      <div className="mb-2">
        <span
          className="text-[10px] uppercase tracking-[0.2em] font-medium"
          style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
        >
          Narrative + Theory
        </span>
      </div>

      {/* Narrative log — top half */}
      <div
        ref={logRef}
        className="flex-1 overflow-y-auto overflow-x-hidden mb-3 pr-1"
        style={{
          scrollbarWidth: 'thin',
          scrollbarColor: '#1e293b transparent',
        }}
      >
        {narrativeLog.length === 0 ? (
          <div
            className="flex h-full items-center justify-center text-[10px]"
            style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
          >
            Awaiting first cognitive tick...
          </div>
        ) : (
          <div className="space-y-0.5">
            {narrativeLog.map((entry, i) => (
              <div
                key={`${entry.tick}-${i}`}
                className="flex gap-2 rounded px-1.5 py-0.5"
                style={{
                  background: entry.isDivergent
                    ? 'rgba(245, 158, 11, 0.08)'
                    : 'transparent',
                  borderLeft: entry.isDivergent
                    ? '2px solid #f59e0b'
                    : '2px solid transparent',
                }}
              >
                <span
                  className="shrink-0 text-[9px] tabular-nums"
                  style={{
                    color: '#334155',
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {String(entry.tick).padStart(4, '0')}
                </span>
                <span
                  className="text-[10px] leading-snug"
                  style={{
                    color: entry.isDivergent ? '#f59e0b' : '#94a3b8',
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {entry.text}
                  {entry.isDivergent && (
                    <span className="ml-1 text-[8px] opacity-60">
                      [DIVERGENCE]
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Divider */}
      <div
        className="mb-2 h-px shrink-0"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(100,200,255,0.1) 50%, transparent 100%)',
        }}
      />

      {/* Theory panel — bottom half */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between">
          <span
            className="text-[9px] uppercase tracking-wider"
            style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
          >
            Active Theory
          </span>
          {theory && (
            <span
              className="text-[8px] tabular-nums"
              style={{ color: '#4a5568', fontFamily: "'DM Mono', monospace" }}
            >
              formed: tick {theory.formationTick} | refuted: {theory.refutationCount}x
            </span>
          )}
        </div>

        {theory ? (
          <>
            {/* Rules */}
            <div className="space-y-0.5">
              {Array.from(theory.rules.entries()).map(([cellType, behavior]) => (
                <div key={cellType} className="flex items-center gap-2">
                  <span
                    className="w-12 text-[9px]"
                    style={{
                      color:
                        cellType === 'nutrient'
                          ? '#22c55e'
                          : cellType === 'toxin'
                            ? '#ef4444'
                            : '#64748b',
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {cellType}
                  </span>
                  <span
                    className="text-[8px]"
                    style={{ color: '#475569', fontFamily: "'DM Mono', monospace" }}
                  >
                    {'\u2192'}
                  </span>
                  <span
                    className="text-[9px]"
                    style={{
                      color:
                        behavior.effect === 'beneficial'
                          ? '#22c55e'
                          : behavior.effect === 'harmful'
                            ? '#ef4444'
                            : '#64748b',
                      fontFamily: "'DM Mono', monospace",
                    }}
                  >
                    {behavior.effect} ({behavior.magnitude.toFixed(1)})
                  </span>
                </div>
              ))}
            </div>

            <ConfidenceBar value={theory.confidence} />
          </>
        ) : (
          <div
            className="text-[9px]"
            style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
          >
            No theory formed yet.
          </div>
        )}

        <PredictionErrorSparkline history={traceHistory} />

        {/* Theory genealogy strip */}
        {traceHistory.length > 5 && (
          <div>
            <span
              className="text-[8px] uppercase tracking-wider"
              style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
            >
              Theory Genealogy
            </span>
            <div className="mt-1 flex h-3 gap-px overflow-hidden rounded-sm">
              {traceHistory.slice(-60).map((t, i) => {
                const s = t.percept as ForagerState;
                const conf = s.activeTheory?.confidence ?? 0.5;
                const refuted = (s.activeTheory?.refutationCount ?? 0) > 0;
                return (
                  <div
                    key={i}
                    className="flex-1"
                    style={{
                      background: refuted
                        ? `rgba(239, 68, 68, ${conf * 0.6})`
                        : `rgba(34, 197, 94, ${conf * 0.6})`,
                      minWidth: 1,
                      transition: 'background 0.2s ease',
                    }}
                    title={`Tick ${t.tickNumber}: conf ${conf.toFixed(2)}`}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
