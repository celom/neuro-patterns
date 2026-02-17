import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Scenario {
  id: number;
  label: string;
  hypothetical: number;
  simulated: number;
  contrastiveValue: number;
}

interface State {
  actual: number;
  scenarios: Scenario[];
  maxScenarios: number;
  time: number;
}

const MAX_SCENARIOS = 6;

function init(): State {
  return {
    actual: 50,
    scenarios: [],
    maxScenarios: MAX_SCENARIOS,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  // Actual state follows a path
  const actual = Math.max(
    10,
    Math.min(
      90,
      s.actual + (Math.random() - 0.48) * 8
    )
  );

  // Generate scenarios via different interventions
  const interventions = [
    { label: '+20 boost', delta: 20 },
    { label: '-15 reduce', delta: -15 },
    { label: 'double', factor: 2, delta: 0 },
    { label: 'invert', invert: true, delta: 0 },
    { label: '+noise', delta: (Math.random() - 0.5) * 40 },
    { label: 'set to 80', set: 80, delta: 0 },
    { label: '-30 drop', delta: -30 },
    { label: '+10 nudge', delta: 10 },
  ];

  // Pick random subset of interventions
  const shuffled = interventions.sort(() => Math.random() - 0.5);
  const selected = shuffled.slice(0, MAX_SCENARIOS);

  const scenarios: Scenario[] = selected.map((int, i) => {
    let hypothetical: number;
    if ('set' in int && int.set !== undefined) {
      hypothetical = int.set;
    } else if ('invert' in int && int.invert) {
      hypothetical = 100 - actual;
    } else if ('factor' in int && int.factor !== undefined) {
      hypothetical = actual * int.factor;
    } else {
      hypothetical = actual + int.delta;
    }
    hypothetical = Math.max(0, Math.min(100, hypothetical));

    // Decoupled simulation: predict outcome without updating
    const simulated = hypothetical * 0.9 + actual * 0.1 + (Math.random() - 0.5) * 5;
    const clampedSim = Math.max(0, Math.min(100, simulated));

    return {
      id: time * 100 + i,
      label: int.label,
      hypothetical,
      simulated: clampedSim,
      contrastiveValue: Math.abs(clampedSim - actual),
    };
  });

  // Sort by contrastive value (descending) and truncate
  scenarios.sort((a, b) => b.contrastiveValue - a.contrastiveValue);

  return { actual, scenarios: scenarios.slice(0, MAX_SCENARIOS), maxScenarios: MAX_SCENARIOS, time };
}

export function CounterfactualViz() {
  const sim = useSimulation(init, step);
  const { actual, scenarios } = sim.state;
  const maxContrast = Math.max(...scenarios.map((s) => s.contrastiveValue), 1);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-rose-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Modal Reasoning
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Repertoire of Counterfactuals
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          &quot;What would happen if...?&quot; Interventions create hypothetical
          scenarios. A decoupled simulator evaluates each without updating the
          world model. Ranked by contrastive value.
        </p>
      </div>

      {/* Actual state */}
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-500 font-mono w-20 text-right">
            Actual
          </span>
          <div className="flex-1 relative h-7 bg-slate-800/40 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition bg-white/15"
              style={{ width: `${actual}%` }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[10px] text-white/60 font-mono">
                {actual.toFixed(1)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Scenarios (branching from actual) */}
      <div className="space-y-2">
        {scenarios.map((sc, i) => {
          const contrastNorm = maxContrast > 0 ? sc.contrastiveValue / maxContrast : 0;
          const opacity = 0.2 + contrastNorm * 0.6;

          return (
            <div key={sc.id} className="flex items-center gap-3">
              {/* Intervention label */}
              <span className="text-[10px] text-slate-500 font-mono w-20 text-right truncate">
                {sc.label}
              </span>

              {/* Scenario bar */}
              <div className="flex-1 relative h-6 bg-slate-800/30 rounded overflow-hidden">
                {/* Actual marker (dotted line) */}
                <div
                  className="absolute inset-y-0 w-px bar-transition"
                  style={{
                    left: `${actual}%`,
                    backgroundColor: 'rgba(255, 255, 255, 0.15)',
                  }}
                />
                {/* Simulated outcome bar */}
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition"
                  style={{
                    width: `${sc.simulated}%`,
                    backgroundColor: `rgba(244, 63, 94, ${opacity})`,
                  }}
                />
                <div className="absolute inset-0 flex items-center px-2 justify-between">
                  <span className="text-[9px] text-white/50 font-mono">
                    {sc.simulated.toFixed(1)}
                  </span>
                </div>
              </div>

              {/* Contrastive value */}
              <div className="w-16 flex items-center gap-1">
                <div
                  className="h-2 rounded-full bar-transition"
                  style={{
                    width: `${contrastNorm * 100}%`,
                    minWidth: '2px',
                    backgroundColor: `rgba(244, 63, 94, ${0.3 + contrastNorm * 0.5})`,
                  }}
                />
                <span className="text-[9px] text-rose-400/60 font-mono">
                  {sc.contrastiveValue.toFixed(1)}
                </span>
              </div>

              {/* Rank indicator */}
              {i === 0 && (
                <span className="text-rose-400 text-[10px]">&#9650;</span>
              )}
              {i > 0 && <span className="w-3" />}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-5 flex items-center gap-4 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-px h-3 bg-white/15" />
          <span>Actual value line</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-rose-500/40" />
          <span>Simulated outcome</span>
        </div>
        <span>Sorted by contrastive value (highest first)</span>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
