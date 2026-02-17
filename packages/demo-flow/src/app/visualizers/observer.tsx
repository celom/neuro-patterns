import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Report {
  value: number;
  confidence: number;
}

interface Observation {
  value: number;
}

interface DivergenceItem {
  magnitude: number;
  index: number;
}

interface State {
  reports: Report[];
  observations: Observation[];
  divergences: DivergenceItem[];
  trueState: number;
  biasPhase: number; // controls when the system "lies"
  time: number;
}

const MAX_HISTORY = 12;

function init(): State {
  return {
    reports: [],
    observations: [],
    divergences: [],
    trueState: 50,
    biasPhase: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  // True state follows a smooth curve
  const trueState = Math.max(
    10,
    Math.min(
      90,
      50 + 30 * Math.sin(time * 0.12) + (Math.random() - 0.5) * 5
    )
  );

  // Bias phase: system periodically becomes "deluded"
  const biasPhase = s.biasPhase + 0.15;
  const biasActive = Math.sin(biasPhase) > 0.3;
  const bias = biasActive ? 20 * Math.sin(biasPhase * 0.7) : 0;

  // Self-report: what the system CLAIMS its state is
  const reportValue = trueState + bias + (Math.random() - 0.5) * 3;
  const confidence = biasActive ? 0.9 : 0.5 + Math.random() * 0.3;
  const report: Report = { value: reportValue, confidence };

  // Observation: what external measurement shows (always accurate)
  const observation: Observation = {
    value: trueState + (Math.random() - 0.5) * 2,
  };

  const reports = [...s.reports, report].slice(-MAX_HISTORY);
  const observations = [...s.observations, observation].slice(-MAX_HISTORY);

  // Detect divergences: confidence-weighted |report - observation|
  const idx = reports.length - 1;
  const magnitude =
    Math.abs(reports[idx].value - observations[idx].value) *
    reports[idx].confidence;
  const divergence: DivergenceItem = { magnitude, index: idx };
  const divergences = [...s.divergences, divergence].slice(-MAX_HISTORY);

  return { reports, observations, divergences, trueState, biasPhase, time };
}

export function ObserverViz() {
  const sim = useSimulation(init, step);
  const { reports, observations, divergences } = sim.state;
  const count = Math.min(reports.length, observations.length);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-amber-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Meta-Cognition
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Heterophenomenological Observer
        </h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Self-reports (what the system claims) vs. observations (external
          measurement). Divergence detection reveals when the system is
          &quot;deluded&quot;.
        </p>
      </div>

      {/* Dual stream comparison */}
      <div className="space-y-1.5">
        {/* Header */}
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] text-amber-400/60 font-mono w-20 text-right">
            Self-Report
          </span>
          <div className="flex-1" />
          <span className="text-[10px] text-slate-500">Divergence</span>
          <div className="flex-1" />
          <span className="text-[10px] text-emerald-400/60 font-mono w-20">
            Observation
          </span>
        </div>

        {Array.from({ length: count }, (_, i) => {
          const report = reports[i];
          const obs = observations[i];
          const div = divergences[i];
          const divNorm = div ? Math.min(1, div.magnitude / 30) : 0;
          const isHigh = divNorm > 0.5;

          return (
            <div key={i} className="flex items-center gap-2">
              {/* Report bar (right-aligned) */}
              <div className="w-20 text-right">
                <span className="text-[9px] text-amber-400/50 font-mono">
                  {report.value.toFixed(0)}
                </span>
              </div>
              <div className="flex-1 relative h-4 bg-slate-800/30 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 rounded bar-transition"
                  style={{
                    width: `${Math.max(0, Math.min(100, report.value))}%`,
                    backgroundColor: `rgba(245, 158, 11, ${0.2 + report.confidence * 0.3})`,
                  }}
                />
              </div>

              {/* Divergence indicator */}
              <div
                className="w-6 h-4 rounded flex items-center justify-center bar-transition"
                style={{
                  backgroundColor: isHigh
                    ? `rgba(239, 68, 68, ${0.2 + divNorm * 0.5})`
                    : `rgba(51, 65, 85, ${0.3 + divNorm * 0.3})`,
                }}
              >
                <div
                  className="w-1.5 h-1.5 rounded-full bar-transition"
                  style={{
                    backgroundColor: isHigh
                      ? `rgba(239, 68, 68, ${0.5 + divNorm * 0.5})`
                      : 'rgba(100, 116, 139, 0.5)',
                  }}
                />
              </div>

              {/* Observation bar (left-aligned) */}
              <div className="flex-1 relative h-4 bg-slate-800/30 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition"
                  style={{
                    width: `${Math.max(0, Math.min(100, obs.value))}%`,
                    backgroundColor: 'rgba(16, 185, 129, 0.3)',
                  }}
                />
              </div>
              <div className="w-20">
                <span className="text-[9px] text-emerald-400/50 font-mono">
                  {obs.value.toFixed(0)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Divergence timeline */}
      <div className="mt-6">
        <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide block mb-2">
          Divergence Magnitude
        </span>
        <div className="flex gap-px items-end h-8">
          {divergences.map((d, i) => {
            const norm = Math.min(1, d.magnitude / 30);
            return (
              <div
                key={i}
                className="flex-1 rounded-t bar-transition"
                style={{
                  height: `${norm * 100}%`,
                  backgroundColor:
                    norm > 0.5
                      ? `rgba(239, 68, 68, ${0.3 + norm * 0.5})`
                      : `rgba(100, 116, 139, ${0.2 + norm * 0.3})`,
                  minHeight: '2px',
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-amber-500/40" />
          <span>Self-report (confidence-weighted)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-emerald-500/30" />
          <span>Observation (ground truth)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-red-500/60" />
          <span>Divergence detected</span>
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
