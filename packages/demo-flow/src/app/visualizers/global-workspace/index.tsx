import { useRef, useState } from 'react';
import { Controls } from '../../controls';
import { useSimulation } from '../../use-simulation';
import { DispatchCanvas } from './attention-canvas';
import { ChallengeContent } from './challenge-content';
import {
  createEOCWorkspace,
  resetBusyState,
  DEPT_DEFS,
  getDispatchInsight,
  getWhat,
  getWhy,
  initState,
  PHASE_META,
  stepState,
} from './utils';

export function GlobalWorkspaceViz() {
  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );

  const awRef = useRef(createEOCWorkspace());

  const sim = useSimulation(
    () => {
      resetBusyState();
      return initState();
    },
    (s) => stepState(s, awRef.current),
    500,
  );

  const phaseMeta = PHASE_META[sim.state.phase];
  const { broadcastLog, departments } = sim.state;

  const showResponsePanel =
    (sim.state.phase === 'respond' || sim.state.phase === 'propose') &&
    sim.state.systemResponse !== '';

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Integration
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Global Workspace Broadcast
        </h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Six departments report events to a shared dispatch channel. Only the
          most urgent event gets broadcast &mdash; but the real coordination
          emerges from how every department reacts.
        </p>
      </div>

      {/* Pandemonium contrast */}
      <div className="mb-5 rounded-lg border border-slate-700/30 bg-slate-800/10 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-2 block">
          How is this different from Pandemonium?
        </span>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <span className="text-[10px] font-medium text-amber-400/80">
                Pandemonium
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Asks <em className="text-slate-400">&ldquo;who acts?&rdquo;</em>
              &mdash; one demon wins, the rest are suppressed. The story ends at
              selection.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <div className="w-1.5 h-1.5 rounded-full bg-violet-400" />
              <span className="text-[10px] font-medium text-violet-400/80">
                Global Workspace
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Asks <em className="text-slate-400">&ldquo;what matters?&rdquo;</em>
              &mdash; one event wins attention, then <em className="text-slate-400">every</em>{' '}
              specialist reacts. The story begins at selection.
            </p>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-5 border-b border-slate-800/60">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'simulation'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          Simulation
        </button>
        <button
          onClick={() => setActiveTab('challenge')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'challenge'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          In Practice
        </button>
      </div>

      {/* ── Simulation tab ── */}
      {activeTab === 'simulation' && (
        <>
          {/* Narrative panel */}
          <div className="mb-5 rounded-lg border border-slate-700/40 bg-slate-800/20 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex min-h-9 items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 shrink-0">
                  What
                </span>
                <p className="text-[12px] text-slate-300 leading-snug">
                  {getWhat(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex min-h-9 items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/70 shrink-0">
                  Why
                </span>
                <p className="text-[12px] text-slate-400 leading-snug">
                  {getWhy(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2 flex items-center gap-2">
              <span
                className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${phaseMeta.badge}`}
              >
                {phaseMeta.label}
              </span>
              <span className="text-[11px] text-slate-500">
                {phaseMeta.mechanism}
              </span>
            </div>
          </div>

          {/* Dispatch Canvas */}
          <DispatchCanvas state={sim.state} />

          {/* Response Panel — visible during RESPOND + persists until next COMPETE */}
          {showResponsePanel && (
            <div className="mt-4 rounded-lg border border-rose-500/20 bg-rose-500/[0.03] overflow-hidden">
              <div className="px-4 py-2 border-b border-rose-500/10 flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-rose-400/80">
                  Coordinated Response
                </span>
                {sim.state.winnerEvent && (
                  <span className="text-[10px] text-slate-400 ml-auto">
                    to{' '}
                    <span className="text-slate-300 font-medium">
                      {sim.state.winnerEvent}
                    </span>
                  </span>
                )}
              </div>
              <div className="px-4 py-3">
                <div className="flex flex-wrap gap-2">
                  {departments
                    .filter(
                      (d) =>
                        d.id !== sim.state.winnerId && d.reactionAction,
                    )
                    .map((dept) => (
                      <div
                        key={dept.id}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-700/30 bg-slate-800/30"
                      >
                        <span className="text-[12px]">{dept.icon}</span>
                        <div>
                          <div
                            className="text-[9px] font-medium"
                            style={{ color: dept.color }}
                          >
                            {dept.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {dept.reactionAction}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
                {sim.state.systemResponse && (
                  <p className="text-[10px] text-slate-500 mt-2.5 leading-relaxed border-t border-slate-700/20 pt-2">
                    <span className="text-slate-600 font-medium">System:</span>{' '}
                    {sim.state.systemResponse}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Dispatch Log */}
          {broadcastLog.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                  Dispatch Log
                </span>
                <span className="text-[10px] text-slate-600 font-mono">
                  last {broadcastLog.length}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {broadcastLog.map((entry, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-1.5 px-2 py-1 rounded border border-slate-700/30 bg-slate-800/30"
                  >
                    <div
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: entry.sourceColor }}
                    />
                    <span
                      className="text-[10px] font-medium"
                      style={{ color: entry.sourceColor }}
                    >
                      {entry.sourceName}
                    </span>
                    <span className="text-[9px] text-slate-600 max-w-[120px] truncate">
                      {entry.event}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Insight */}
          {sim.state.winnerHistory.length >= 3 && (
            <div className="mt-4 px-3 py-2 rounded-md border border-slate-700/30 bg-slate-800/20">
              <div className="flex items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-amber-400/70 shrink-0">
                  Insight
                </span>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {getDispatchInsight(sim.state)}
                </p>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
            {DEPT_DEFS.map((d) => (
              <div key={d.id} className="flex items-center gap-1.5">
                <div
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ backgroundColor: d.color }}
                />
                <span>{d.name}</span>
              </div>
            ))}
            <div className="flex items-center gap-1.5">
              <span className="text-violet-400">&#9733;</span>
              <span>Winner</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg width="14" height="10" viewBox="0 0 14 10">
                <path
                  d="M 1 5 A 4 4 0 0 1 9 5"
                  fill="none"
                  stroke="rgb(148, 163, 184)"
                  strokeWidth={1.5}
                  strokeLinecap="round"
                />
              </svg>
              <span>Busy arc</span>
            </div>
          </div>

          <Controls sim={sim as ReturnType<typeof useSimulation>} />
        </>
      )}

      {/* ── Challenge tab ── */}
      {activeTab === 'challenge' && <ChallengeContent />}
    </div>
  );
}
