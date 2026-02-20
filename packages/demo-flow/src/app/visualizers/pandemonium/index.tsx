import { useRef, useState } from 'react';
import { Controls } from '../../controls';
import { useSimulation } from '../../use-simulation';
import { ChallengeContent } from './challenge-content';
import { DemonArena } from './demon-arena';
import {
  DEMON_SPECS,
  getCompetitionInsight,
  getWhat,
  getWhy,
  initState,
  PHASE_META,
  stepState,
  STRATEGY_META,
  type StrategyId,
} from './utils';

const ENV_BARS: {
  key: 'threat' | 'hunger' | 'energy' | 'social';
  label: string;
  color: string;
}[] = [
  { key: 'threat', label: 'Threat', color: 'rgb(239, 68, 68)' },
  { key: 'hunger', label: 'Hunger', color: 'rgb(34, 197, 94)' },
  { key: 'energy', label: 'Energy', color: 'rgb(96, 165, 250)' },
  { key: 'social', label: 'Social', color: 'rgb(34, 211, 238)' },
];

export function PandemoniumViz() {
  const [strategy, setStrategy] = useState<StrategyId>('wta');
  const strategyRef = useRef(strategy);
  strategyRef.current = strategy;

  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );

  const sim = useSimulation(
    initState,
    (s) => stepState(s, strategyRef.current),
    500,
  );

  const phaseMeta = PHASE_META[sim.state.phase];
  const { ambiguityHistory } = sim.state;
  const maxAmbiguity = Math.max(...ambiguityHistory, 0.01);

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
        <h2 className="text-2xl font-bold tracking-tight">
          Pandemonium Engine
        </h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Behavioral drives compete in parallel as the environment shifts. An
          inhibition strategy resolves the competition.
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
          {/* Strategy toggle */}
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
              Inhibition
            </span>
            <div className="flex gap-0.5 rounded-md border border-slate-700/40 p-0.5">
              {(['wta', 'top3', 'softmax'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setStrategy(s)}
                  className={`px-2.5 py-1 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                    strategy === s
                      ? 'bg-violet-500/20 text-violet-400'
                      : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {STRATEGY_META[s].label}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-slate-600">
              {STRATEGY_META[strategy].subtitle}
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
                  {getWhy(sim.state, strategy)}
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

          {/* Environment readout */}
          <div className="mb-5 grid grid-cols-4 gap-3">
            {ENV_BARS.map((bar) => {
              const value = sim.state.environment[bar.key];
              return (
                <div key={bar.key}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] text-slate-500">
                      {bar.label}
                    </span>
                    <span className="text-[10px] font-mono text-slate-600">
                      {value.toFixed(0)}
                    </span>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden bg-slate-800/60">
                    <div
                      className="h-full rounded-full bar-transition"
                      style={{
                        width: `${value}%`,
                        backgroundColor: bar.color,
                        opacity: 0.6,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Demon Arena */}
          <DemonArena state={sim.state} strategy={strategy} />

          {/* Competition intensity sparkline */}
          {ambiguityHistory.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                  Competition Intensity
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {sim.state.ambiguity.toFixed(2)}
                </span>
              </div>
              <div className="flex gap-px items-end h-10 mb-2">
                {ambiguityHistory.map((a, i) => (
                  <div
                    key={i}
                    className="flex-1 min-w-[4px] rounded-t transition-all duration-300"
                    style={{
                      height: `${Math.max(4, (a / maxAmbiguity) * 100)}%`,
                      backgroundColor: `rgba(251, 191, 36, ${0.15 + (a / maxAmbiguity) * 0.45})`,
                    }}
                  />
                ))}
              </div>
              <div className="flex items-baseline gap-2 mt-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-amber-500/60 shrink-0">
                  Insight
                </span>
                <p className="text-[11px] text-slate-500 leading-snug">
                  {getCompetitionInsight(sim.state)}
                </p>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
            {DEMON_SPECS.map((d) => (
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
              <div className="w-3 h-1.5 rounded bg-amber-500/40" />
              <span>Ambiguity</span>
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
