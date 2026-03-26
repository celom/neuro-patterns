// ---------------------------------------------------------------------------
// Narrative + Theory Panel (Fix #4: multiple drafts, Fix #7: divergence)
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef } from 'react';
import type { TickTrace } from '@celom/cognitive-loop';
import type { ForagerState } from '../simulation/types';

interface NarrativePanelProps {
  trace: TickTrace<ForagerState> | null;
  traceHistory: TickTrace<ForagerState>[];
}

interface NarrativeDraft {
  text: string;
  attribution: string; // which demon the draft claims caused the action
  isDominant: boolean;
  isDivergent: boolean; // true if this draft's attribution differs from actual winner
}

interface NarrativeEntry {
  tick: number;
  drafts: NarrativeDraft[];
  actualWinner: string;
}

const ATTRIBUTION_TEMPLATES: Record<string, (s: ForagerState) => string> = {
  'forage-known': (s) => {
    const food = s.visibleCells.find((c) => c.type === 'nutrient');
    return food
      ? `Moving toward detected nutrient at distance ${food.distance.toFixed(1)}.`
      : `Seeking known food sources. Energy at ${(s.energy * 100).toFixed(0)}%.`;
  },
  explore: (s) =>
    `Exploring unknown territory. ${s.visibleCells.length} objects in visual field.`,
  flee: (s) => {
    const threat = s.visibleCells.find((c) => c.type === 'toxin');
    return threat
      ? `Evading threat at distance ${threat.distance.toFixed(1)}. Stress elevated.`
      : `Retreating from perceived danger. Arousal: ${(s.arousal * 100).toFixed(0)}%.`;
  },
  rest: (s) =>
    `Holding position. Conserving energy at ${(s.energy * 100).toFixed(0)}%.`,
  'test-theory': () =>
    `Probing uncertain cell to test current environmental theory.`,
  'approach-agent': () =>
    `Approaching nearby agent — may lead to resource discovery.`,
};

function getActualWinner(trace: TickTrace<ForagerState>): string {
  const action = trace.action as ForagerState;
  return action._attribution ?? 'unknown';
}

/**
 * Generate multiple narrative drafts — the press secretary confabulates
 * several plausible explanations. The dominant draft matches the narrative's
 * best guess; alternatives show what other demons might have claimed.
 */
function generateNarrativeEntry(trace: TickTrace<ForagerState>): NarrativeEntry {
  const state = trace.percept;
  const actualWinner = getActualWinner(trace);

  // Build 2-3 drafts with different attributions
  const drafts: NarrativeDraft[] = [];

  // Draft 1: the press secretary's confabulation — picks the most plausible
  // explanation based on visible state (may or may not match actual winner)
  const confabulatedAttribution = pickPlausibleAttribution(state);
  const template = ATTRIBUTION_TEMPLATES[confabulatedAttribution];
  drafts.push({
    text: template ? template(state) : `Executing action. State: nominal.`,
    attribution: confabulatedAttribution,
    isDominant: true,
    isDivergent: confabulatedAttribution !== actualWinner,
  });

  // Draft 2: what the actual winner would say (if different)
  if (confabulatedAttribution !== actualWinner && ATTRIBUTION_TEMPLATES[actualWinner]) {
    drafts.push({
      text: ATTRIBUTION_TEMPLATES[actualWinner](state),
      attribution: actualWinner,
      isDominant: false,
      isDivergent: false,
    });
  }

  // Draft 3: a random alternative for richness
  const alternativeKeys = Object.keys(ATTRIBUTION_TEMPLATES).filter(
    (k) => k !== confabulatedAttribution && k !== actualWinner,
  );
  if (alternativeKeys.length > 0) {
    const altKey =
      alternativeKeys[trace.tickNumber % alternativeKeys.length];
    const altTemplate = ATTRIBUTION_TEMPLATES[altKey];
    if (altTemplate) {
      drafts.push({
        text: altTemplate(state),
        attribution: altKey,
        isDominant: false,
        isDivergent: true,
      });
    }
  }

  return { tick: trace.tickNumber, drafts, actualWinner };
}

/**
 * The press secretary picks the most "plausible" explanation
 * based on visible state — this is the confabulation mechanism.
 * It may or may not match the actual competition winner.
 */
function pickPlausibleAttribution(s: ForagerState): string {
  const hasFood = s.visibleCells.some((c) => c.type === 'nutrient');
  const hasThreat = s.visibleCells.some((c) => c.type === 'toxin');

  if (hasThreat && s.arousal > 0.3) return 'flee';
  if (hasFood && s.energy < 0.7) return 'forage-known';
  if (s.energy > 0.7) return 'rest';
  return 'explore';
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
              value > 0.6 ? '#22c55e' : value > 0.3 ? '#f59e0b' : '#ef4444',
            transition: 'width 0.3s ease, background 0.3s ease',
            boxShadow:
              value < 0.3 ? '0 0 6px rgba(239, 68, 68, 0.4)' : 'none',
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
    .map(
      (v, i) =>
        `${(i / (errors.length - 1)) * (w - 2) + 1},${h - 1 - v * (h - 2)}`,
    )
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
    return traceHistory.slice(-20).map((t) => generateNarrativeEntry(t));
  }, [traceHistory]);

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

      {/* Narrative log with multiple drafts */}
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
          <div className="space-y-1">
            {narrativeLog.map((entry, i) => (
              <div key={`${entry.tick}-${i}`} className="space-y-0">
                {entry.drafts.map((draft, di) => (
                  <div
                    key={`${entry.tick}-${di}`}
                    className="flex gap-2 rounded px-1.5 py-0.5"
                    style={{
                      background: draft.isDivergent && draft.isDominant
                        ? 'rgba(245, 158, 11, 0.08)'
                        : 'transparent',
                      borderLeft:
                        draft.isDivergent && draft.isDominant
                          ? '2px solid #f59e0b'
                          : draft.isDominant
                            ? '2px solid transparent'
                            : '2px solid rgba(51, 65, 85, 0.2)',
                      opacity: draft.isDominant ? 1 : 0.35,
                    }}
                  >
                    {draft.isDominant && (
                      <span
                        className="shrink-0 text-[9px] tabular-nums"
                        style={{
                          color: '#334155',
                          fontFamily: "'DM Mono', monospace",
                        }}
                      >
                        {String(entry.tick).padStart(4, '0')}
                      </span>
                    )}
                    {!draft.isDominant && (
                      <span className="w-[33px] shrink-0" />
                    )}
                    <span
                      className="text-[10px] leading-snug"
                      style={{
                        color:
                          draft.isDivergent && draft.isDominant
                            ? '#f59e0b'
                            : draft.isDominant
                              ? '#94a3b8'
                              : '#475569',
                        fontFamily: "'DM Mono', monospace",
                      }}
                    >
                      {draft.text}
                      {draft.isDivergent && draft.isDominant && (
                        <span className="ml-1 text-[8px] opacity-60">
                          [CONFABULATION — actual: {entry.actualWinner}]
                        </span>
                      )}
                    </span>
                  </div>
                ))}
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

      {/* Theory panel */}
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
              style={{
                color: '#4a5568',
                fontFamily: "'DM Mono', monospace",
              }}
            >
              formed: tick {theory.formationTick} | refuted:{' '}
              {theory.refutationCount}x
            </span>
          )}
        </div>

        {theory ? (
          <>
            <div className="space-y-0.5">
              {Array.from(theory.rules.entries()).map(
                ([cellType, behavior]) => (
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
                      style={{
                        color: '#475569',
                        fontFamily: "'DM Mono', monospace",
                      }}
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
                ),
              )}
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
