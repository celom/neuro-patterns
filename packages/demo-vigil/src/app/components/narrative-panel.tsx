import { useEffect, useRef } from 'react';
import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import type { SensorReading, Interpretation } from '../../domain/types';

interface Props {
  traces: TickTrace<SensorReading>[];
}

const LABELS: Interpretation[] = ['normal', 'spike', 'drift', 'fault'];

interface LogEntry {
  tick: number;
  text: string;
  level: 'normal' | 'warn' | 'error';
}

function describeTrace(trace: TickTrace<SensorReading>): LogEntry | null {
  const tick = trace.tickNumber;
  const value = trace.percept.value;
  const prediction = trace.prediction?.value;
  const selected = trace.competitionTrace?.selected;
  const allBids = trace.competitionTrace?.rawBids ?? [];
  let winnerIdx = 0;
  if (selected && selected.length > 0) {
    winnerIdx = allBids.findIndex((b) => b === selected[0]);
    if (winnerIdx < 0) winnerIdx = 0;
  }
  const label = LABELS[winnerIdx] ?? 'normal';
  const strength = selected?.[0]?.strength ?? 0;

  if (Number.isNaN(value)) {
    return { tick, text: 'SENSOR FAULT — dropout detected, switching to last known state', level: 'error' };
  }

  if (label === 'spike') {
    const err = prediction != null ? Math.abs(value - prediction).toFixed(1) : '?';
    return {
      tick,
      text: `SPIKE detected — value=${value.toFixed(1)} err=${err} salience=${strength.toFixed(2)}`,
      level: 'error',
    };
  }

  if (label === 'drift') {
    return {
      tick,
      text: `DRIFT observed — value=${value.toFixed(1)} confidence=${strength.toFixed(2)}`,
      level: 'warn',
    };
  }

  if (tick % 10 === 0) {
    return { tick, text: `Baseline nominal at ${value.toFixed(1)}`, level: 'normal' };
  }

  return null;
}

const LEVEL_COLOR: Record<string, string> = {
  normal: 'var(--text-dim)',
  warn: 'var(--amber)',
  error: 'var(--danger)',
};

const LEVEL_TICK_COLOR: Record<string, string> = {
  normal: 'var(--text-faint)',
  warn: 'color-mix(in srgb, var(--amber) 50%, transparent)',
  error: 'color-mix(in srgb, var(--danger) 50%, transparent)',
};

export function NarrativePanel({ traces }: Props) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const latest = traces[traces.length - 1];
  const narrativeState = latest?.narrativeState;

  const entries = traces
    .slice(-60)
    .map(describeTrace)
    .filter(Boolean) as LogEntry[];

  const visibleEntries = entries.slice(-16);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [visibleEntries.length]);

  return (
    <div className="h-full flex flex-col px-5 py-3">
      <div className="flex items-center justify-between mb-2">
        <div className="panel-header">Narrative Log</div>
        {narrativeState && (
          <span className="font-data text-[10px]" style={{ color: 'var(--text-dim)' }}>
            COH={narrativeState.coherence.toFixed(2)}
          </span>
        )}
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto custom-scroll"
        style={{ background: 'rgba(0,0,0,0.2)', borderRadius: 'var(--radius)', border: '1px solid var(--border-dim)' }}
      >
        <div className="p-3 space-y-0.5">
          {visibleEntries.length === 0 ? (
            <div className="flex items-center gap-1 font-data text-[11px]" style={{ color: 'var(--text-faint)' }}>
              <span className="animate-blink">_</span>
              <span>awaiting signal...</span>
            </div>
          ) : (
            visibleEntries.map((entry, i) => (
              <div key={`${entry.tick}-${i}`} className="flex gap-2 font-data text-[11px] leading-relaxed animate-fade-in">
                <span className="flex-none w-10 text-right tabular-nums" style={{ color: LEVEL_TICK_COLOR[entry.level] }}>
                  {String(entry.tick).padStart(4, '0')}
                </span>
                <span className="flex-none" style={{ color: LEVEL_COLOR[entry.level], opacity: 0.4 }}>|</span>
                <span style={{ color: LEVEL_COLOR[entry.level] }}>{entry.text}</span>
              </div>
            ))
          )}
          {visibleEntries.length > 0 && (
            <div className="flex gap-2 font-data text-[11px]">
              <span className="w-10" />
              <span style={{ color: 'var(--text-faint)', opacity: 0.4 }}>|</span>
              <span className="animate-blink" style={{ color: 'var(--phosphor-dim)' }}>_</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
