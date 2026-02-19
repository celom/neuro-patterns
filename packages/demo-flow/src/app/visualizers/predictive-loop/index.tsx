import type { PredictiveHierarchy } from '@neuro-patterns/neuro-patterns';
import { useEffect, useRef, useState } from 'react';
import { Controls } from '../../controls';
import { useSimulation } from '../../use-simulation';
import { ChallengeContent } from './challenge-content';
import { LayerTracer } from './layer-tracer';
import { TrajectoryCanvas } from './trajectory-canvas';
import {
  buildHierarchy,
  getImprovement,
  getWhat,
  getWhy,
  initState,
  PHASE_META,
  stepWithTrace,
  type LayerMode,
  type Vector,
} from './utils';

export function PredictiveLoopViz() {
  const [mode, setMode] = useState<LayerMode>('track');
  const hierarchyRef = useRef<PredictiveHierarchy<Vector> | null>(null);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const sim = useSimulation(
    () => {
      hierarchyRef.current = buildHierarchy(modeRef.current);
      return initState();
    },
    (s) => stepWithTrace(s, hierarchyRef.current!),
    400,
  );

  // Reset simulation when mode changes (skip initial mount)
  const mountedRef = useRef(false);
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    sim.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );
  const { surpriseHistory, totalSurprise } = sim.state;
  const phaseMeta = PHASE_META[sim.state.phase];
  const maxSurprise = Math.max(...surpriseHistory, 1);
  const improvement = getImprovement(sim.state);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Predictive Loop</h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Scenario: a dot moves across the canvas. The hierarchy learns its
          motion pattern &mdash; watch predictions converge and errors spike on
          surprise.
        </p>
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
          {/* Mode toggle */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
              Mode
            </span>
            <div className="flex gap-0.5 rounded-md border border-slate-700/40 p-0.5">
              {(['track', 'forecast'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setMode(m)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                    mode === m
                      ? 'bg-violet-500/20 text-violet-400'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {m === 'track' ? 'Track' : 'Forecast'}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-slate-600">
              {mode === 'track'
                ? 'Ghost converges from behind'
                : 'Ghost anticipates ahead'}
            </span>
          </div>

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

          {/* Canvas */}
          <TrajectoryCanvas state={sim.state} />

          {/* Layer tracer */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                Layer Tracer
              </span>
              <span className="text-[9px] text-slate-600">
                high abstraction &rarr; low
              </span>
            </div>
            <LayerTracer state={sim.state} />
          </div>

          {/* Prediction accuracy sparkline */}
          {surpriseHistory.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                  Total Error
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {totalSurprise.toFixed(1)}
                </span>
              </div>
              <div className="flex gap-px items-end h-10 mb-2">
                {surpriseHistory.map((s, i) => (
                  <div
                    key={i}
                    className="flex-1 min-w-[4px] rounded-t transition-all duration-300"
                    style={{
                      height: `${Math.max(4, (s / maxSurprise) * 100)}%`,
                      backgroundColor: `rgba(239, 68, 68, ${0.15 + (s / maxSurprise) * 0.45})`,
                    }}
                  />
                ))}
              </div>

              {improvement && (
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-500/60 shrink-0">
                    Better?
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {improvement}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-violet-500" />
              <span>Actual position</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-violet-500/25" />
              <span>Prediction ghost</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded bg-red-500/60" />
              <span>Error vector</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded bg-violet-500/30" />
              <span>Trail</span>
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
