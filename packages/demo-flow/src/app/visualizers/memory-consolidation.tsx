import { useState } from 'react';
import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Trace {
  value: number;
  priority: number;
  id: number;
}

interface State {
  buffer: Trace[];
  consolidated: number[];
  replaying: number[]; // IDs currently being replayed
  nextId: number;
  time: number;
}

const BUFFER_CAPACITY = 8;
const REPLAY_BATCH = 3;

const PRIORITY_COLORS = [
  'rgba(16, 185, 129, 0.4)', // low
  'rgba(16, 185, 129, 0.5)',
  'rgba(245, 158, 11, 0.5)', // medium
  'rgba(245, 158, 11, 0.6)',
  'rgba(239, 68, 68, 0.5)', // high
];

function getPriorityColor(priority: number): string {
  const idx = Math.min(
    PRIORITY_COLORS.length - 1,
    Math.floor(priority * PRIORITY_COLORS.length)
  );
  return PRIORITY_COLORS[idx];
}

function init(): State {
  return {
    buffer: [],
    consolidated: [],
    replaying: [],
    nextId: 0,
    time: 0,
  };
}

function createStep(strategy: string) {
  return function step(s: State): State {
    const time = s.time + 1;
    const isReplayPhase = time % 3 === 0 && s.buffer.length >= REPLAY_BATCH;

    if (isReplayPhase) {
      // Replay phase: select traces and consolidate
      let selected: Trace[];
      const bufferCopy = [...s.buffer];

      if (strategy === 'prioritized') {
        bufferCopy.sort((a, b) => b.priority - a.priority);
        selected = bufferCopy.slice(0, REPLAY_BATCH);
      } else if (strategy === 'sequential') {
        // Most recent first
        selected = bufferCopy.slice(-REPLAY_BATCH).reverse();
      } else {
        // Uniform random
        const shuffled = bufferCopy.sort(() => Math.random() - 0.5);
        selected = shuffled.slice(0, REPLAY_BATCH);
      }

      const selectedIds = new Set(selected.map((t) => t.id));
      const remaining = s.buffer.filter((t) => !selectedIds.has(t.id));
      const newConsolidated = [
        ...s.consolidated,
        ...selected.map((t) => t.value),
      ];

      return {
        buffer: remaining,
        consolidated: newConsolidated.slice(-20), // keep last 20
        replaying: selected.map((t) => t.id),
        nextId: s.nextId,
        time,
      };
    } else {
      // Encode phase: add new trace to buffer
      const value = Math.round(Math.random() * 100);
      const priority = Math.random();
      const newTrace: Trace = { value, priority, id: s.nextId };

      let buffer = [...s.buffer, newTrace];
      // FIFO eviction if over capacity
      if (buffer.length > BUFFER_CAPACITY) {
        buffer = buffer.slice(buffer.length - BUFFER_CAPACITY);
      }

      return {
        buffer,
        consolidated: s.consolidated,
        replaying: [],
        nextId: s.nextId + 1,
        time,
      };
    }
  };
}

export function MemoryConsolidationViz() {
  const [strategy, setStrategy] = useState<
    'uniform' | 'prioritized' | 'sequential'
  >('prioritized');

  const sim = useSimulation(init, createStep(strategy));
  const { buffer, consolidated, replaying } = sim.state;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Temporal
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Memory Consolidation Loop
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Fast buffer encodes experiences. Periodic replay selects traces for
          slow consolidation. Prevents catastrophic interference.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-8">
        {/* Buffer column */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] text-slate-500 font-mono uppercase tracking-wide">
              Buffer
            </span>
            <span className="text-[10px] text-slate-600 font-mono">
              {buffer.length}/{BUFFER_CAPACITY}
            </span>
          </div>
          <div className="space-y-1">
            {Array.from({ length: BUFFER_CAPACITY }, (_, i) => {
              const trace = buffer[i];
              if (!trace) {
                return (
                  <div
                    key={`empty-${i}`}
                    className="h-7 rounded bg-slate-800/20 border border-slate-800/30 border-dashed"
                  />
                );
              }
              const isReplaying = replaying.includes(trace.id);
              return (
                <div
                  key={trace.id}
                  className="h-7 rounded relative overflow-hidden bar-transition"
                  style={{
                    backgroundColor: 'rgba(30, 41, 59, 0.5)',
                    borderLeft: `3px solid ${getPriorityColor(trace.priority)}`,
                    opacity: isReplaying ? 0.4 : 1,
                    transform: isReplaying
                      ? 'translateX(20px)'
                      : 'translateX(0)',
                  }}
                >
                  <div
                    className="absolute inset-y-0 left-0 bar-transition"
                    style={{
                      width: `${trace.value}%`,
                      backgroundColor: getPriorityColor(trace.priority),
                    }}
                  />
                  <div className="absolute inset-0 flex items-center justify-between px-2">
                    <span className="text-[9px] text-white/60 font-mono">
                      {trace.value}
                    </span>
                    <span className="text-[9px] text-white/30 font-mono">
                      p:{trace.priority.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Consolidated column */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] text-slate-500 font-mono uppercase tracking-wide">
              Consolidated
            </span>
            <span className="text-[10px] text-slate-600 font-mono">
              {consolidated.length}
            </span>
          </div>
          <div className="space-y-1">
            {consolidated.length === 0 ? (
              <div className="h-7 rounded bg-slate-800/20 border border-slate-800/30 border-dashed flex items-center justify-center">
                <span className="text-[9px] text-slate-600">
                  awaiting replay
                </span>
              </div>
            ) : (
              consolidated.slice(-BUFFER_CAPACITY).map((val, i) => (
                <div
                  key={`c-${i}`}
                  className="h-7 rounded relative overflow-hidden"
                  style={{ backgroundColor: 'rgba(30, 41, 59, 0.3)' }}
                >
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${val}%`,
                      backgroundColor: 'rgba(16, 185, 129, 0.25)',
                    }}
                  />
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-[9px] text-emerald-400/60 font-mono">
                      {val}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Replay strategy selector */}
      <div className="mt-6 flex items-center gap-2">
        <span className="text-[10px] text-slate-500 uppercase tracking-wide mr-1">
          Replay
        </span>
        {(['uniform', 'prioritized', 'sequential'] as const).map((s) => (
          <button
            key={s}
            onClick={() => setStrategy(s)}
            className={`px-3 py-1 text-xs rounded transition-colors cursor-pointer capitalize ${
              strategy === s
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <span>Left border color = priority level.</span>
        <span>Every 3rd step triggers replay.</span>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
