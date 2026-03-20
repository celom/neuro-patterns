import { useState } from 'react';
import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import type { SensorReading, Interpretation } from '../../domain/types';

interface Props {
  traces: TickTrace<SensorReading>[];
}

const LABELS: Interpretation[] = ['normal', 'spike', 'drift', 'fault'];

const INTERP_COLOR: Record<Interpretation, string> = {
  normal: 'var(--phosphor)',
  spike: 'var(--danger)',
  drift: 'var(--amber)',
  fault: 'var(--fault)',
};

function getInterpretation(trace: TickTrace<SensorReading>): Interpretation {
  const selected = trace.competitionTrace?.selected;
  if (!selected || selected.length === 0) return 'normal';
  const allBids = trace.competitionTrace?.rawBids ?? [];
  const idx = allBids.findIndex((b) => b === selected[0]);
  return LABELS[idx < 0 ? 0 : idx] ?? 'normal';
}

export function TickInspector({ traces }: Props) {
  const [expandedTick, setExpandedTick] = useState<number | null>(null);
  const recentTraces = traces.slice(-30).reverse();

  return (
    <div className="h-full flex flex-col">
      <div className="flex-none px-4 pt-4 pb-2">
        <div className="panel-header">Tick Inspector</div>
      </div>

      {recentTraces.length === 0 ? (
        <div className="flex-1 flex items-center justify-center font-data text-[11px]" style={{ color: 'var(--text-faint)' }}>
          NO DATA
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto custom-scroll px-2 pb-2">
          {/* Column headers */}
          <div className="flex items-center gap-1 px-2 py-1 font-display text-[8px] tracking-wider" style={{ color: 'var(--text-faint)' }}>
            <span className="w-9">TICK</span>
            <span className="w-2" />
            <span className="flex-1">VALUE</span>
            <span className="w-12 text-right">PRED</span>
            <span className="w-10 text-right">MS</span>
          </div>

          {recentTraces.map((trace) => {
            const isExpanded = expandedTick === trace.tickNumber;
            const value = trace.percept.value;
            const pred = trace.prediction?.value;
            const interp = getInterpretation(trace);
            const interpColor = INTERP_COLOR[interp];
            const divergences = trace.divergences?.length ?? 0;

            return (
              <div key={trace.tickNumber}>
                <button
                  className="w-full flex items-center gap-1 px-2 py-[5px] rounded text-left transition-colors"
                  style={{
                    background: isExpanded ? 'rgba(0,255,136,0.04)' : 'transparent',
                  }}
                  onMouseEnter={(e) => {
                    if (!isExpanded) e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                  }}
                  onMouseLeave={(e) => {
                    if (!isExpanded) e.currentTarget.style.background = 'transparent';
                  }}
                  onClick={() => setExpandedTick(isExpanded ? null : trace.tickNumber)}
                >
                  <span className="font-data text-[10px] w-9 tabular-nums" style={{ color: 'var(--text-dim)' }}>
                    {String(trace.tickNumber).padStart(4, '0')}
                  </span>

                  {/* Interpretation dot */}
                  <span className="w-2 flex justify-center">
                    <span
                      className="inline-block w-[5px] h-[5px] rounded-full"
                      style={{ background: interpColor, boxShadow: `0 0 4px ${interpColor}` }}
                    />
                  </span>

                  <span className="font-data text-[11px] flex-1 tabular-nums" style={{ color: 'var(--text)' }}>
                    {Number.isNaN(value) ? 'NaN' : value.toFixed(1)}
                  </span>

                  <span className="font-data text-[10px] w-12 text-right tabular-nums" style={{ color: 'var(--teal)', opacity: 0.6 }}>
                    {pred != null && !Number.isNaN(pred) ? pred.toFixed(1) : '-'}
                  </span>

                  <span className="font-data text-[9px] w-10 text-right tabular-nums" style={{ color: 'var(--text-faint)' }}>
                    {trace.durationMs.toFixed(1)}
                  </span>
                </button>

                {isExpanded && (
                  <div
                    className="mx-2 mb-1 px-3 py-2 rounded font-data text-[10px] space-y-1 animate-fade-in"
                    style={{ background: 'rgba(0,0,0,0.3)', border: '1px solid var(--border-dim)' }}
                  >
                    <Row label="percept" value={Number.isNaN(value) ? 'NaN (fault)' : value.toFixed(3)} />
                    <Row label="predict" value={pred != null ? pred.toFixed(3) : 'null'} color="var(--teal)" />

                    {trace.broadcast && (
                      <Row
                        label="broadcast"
                        value={`${trace.broadcast.source} [${trace.broadcast.salience.toFixed(2)}]`}
                        color="var(--amber)"
                      />
                    )}

                    <Row label="action" value={Number.isNaN(trace.action.value) ? 'NaN' : trace.action.value.toFixed(3)} />
                    <Row label="diverge" value={String(divergences)} />

                    {trace.appraisal && (
                      <Row label="salience" value={trace.appraisal.salience.toFixed(3)} color="var(--amber)" />
                    )}

                    {trace.competitionTrace && (
                      <div className="pt-1" style={{ borderTop: '1px solid var(--border-dim)' }}>
                        <span style={{ color: 'var(--text-faint)' }}>bids </span>
                        {trace.competitionTrace.rawBids.map((b, i) => (
                          <span key={i} style={{ color: INTERP_COLOR[LABELS[i]] }}>
                            {LABELS[i][0]}={b.strength.toFixed(2)}{' '}
                          </span>
                        ))}
                      </div>
                    )}

                    {trace.counterfactuals.length > 0 && (
                      <Row label="cf" value={`${trace.counterfactuals.length} scenario(s)`} />
                    )}

                    <Row label="signals" value={`${trace.signals.length} emitted`} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <div className="flex gap-2">
      <span className="w-14 text-right" style={{ color: 'var(--text-faint)' }}>
        {label}
      </span>
      <span style={{ color: color ?? 'var(--text-dim)' }}>{value}</span>
    </div>
  );
}
