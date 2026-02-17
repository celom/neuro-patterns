import { Controls } from '../controls';
import { useSimulation } from '../use-simulation';

interface Layer {
  prediction: number;
  error: number;
}

type Phase = 'predict' | 'compare' | 'update';

interface State {
  layers: Layer[];
  input: number;
  prevInput: number;
  phase: Phase;
  surpriseHistory: number[];
  totalSurprise: number;
  prevTotalSurprise: number;
  cycleCount: number;
  time: number;
}

const LAYER_NAMES = ['Sensory', 'Feature', 'Object', 'Context'];
const LAYER_DESCRIPTIONS = [
  'edges, textures, contrasts',
  'shapes, contours, motion',
  'faces, objects, categories',
  'scenes, context, meaning',
];
const LEARNING_RATE = 0.15;

// ---------------------------------------------------------------------------
// Narrative: WHAT is happening (concrete scenario)
// ---------------------------------------------------------------------------
function getWhat(s: State): string {
  const { cycleCount, totalSurprise, prevTotalSurprise, input, prevInput } = s;

  if (cycleCount < 1)
    return 'A light appears and begins to move. The visual system has no prior model \u2014 every prediction is a guess.';

  const shift = Math.abs(input - prevInput);
  const surpriseRising = totalSurprise > prevTotalSurprise + 8;

  if (surpriseRising && shift > 15)
    return 'The light jumped to a new position. Expectations built over previous cycles are suddenly wrong.';
  if (surpriseRising)
    return 'The light changed speed. The system\u2019s model predicted a different trajectory.';
  if (totalSurprise < 10)
    return 'The light follows a rhythm the system has already captured. Predictions arrive before the signal.';
  if (totalSurprise < 20)
    return 'The light continues its arc. The system is refining its model of the trajectory.';
  return 'The light is moving. Each cycle brings the model closer to the true pattern.';
}

// ---------------------------------------------------------------------------
// Narrative: WHY is the system doing this (intent / purpose)
// ---------------------------------------------------------------------------
function getWhy(s: State): string {
  const { phase, totalSurprise, cycleCount } = s;

  if (phase === 'predict') {
    if (cycleCount < 1)
      return 'Generating initial guesses. Without experience, the system defaults to its prior \u2014 but having ANY expectation is better than waiting for raw data.';
    if (totalSurprise < 10)
      return 'The payoff: predictions are generated BEFORE the light arrives. The system can prepare a motor response while the signal is still in transit.';
    return 'Each layer tells the layer below what to expect. If the prediction is right, no further processing is needed \u2014 saving energy and time.';
  }

  if (phase === 'compare') {
    if (totalSurprise > 30)
      return 'Large mismatch. This surprise IS the purpose of the loop \u2014 it\u2019s how the brain detects that reality has diverged from its model. Only errors propagate; correct predictions stay silent.';
    if (totalSurprise < 10)
      return 'Tiny errors. Most of the signal is suppressed because predictions were accurate. The brain transmits only what it got wrong \u2014 an efficient coding scheme.';
    return 'Bottom-up signals carry ONLY the residual \u2014 the part of reality that wasn\u2019t predicted. This is why hierarchical prediction evolved: it compresses the world.';
  }

  // update
  if (totalSurprise > 30)
    return 'Large errors force aggressive plasticity. The system must restructure its model quickly or lose track of the input entirely.';
  if (totalSurprise < 10)
    return 'Micro-adjustments. The model is already good, so learning naturally slows \u2014 stability is now more valuable than speed.';
  return 'Each layer corrects itself in proportion to its error. The learning rate trades off between adapting quickly and staying stable.';
}

// ---------------------------------------------------------------------------
// Narrative: HOW is it better now (improvement / outcome)
// ---------------------------------------------------------------------------
function getImprovement(s: State): string {
  const { surpriseHistory, totalSurprise, prevTotalSurprise, cycleCount } = s;

  if (cycleCount < 2) return '';

  const delta = prevTotalSurprise - totalSurprise;
  const pct =
    prevTotalSurprise > 1
      ? Math.abs(delta / prevTotalSurprise) * 100
      : 0;

  if (delta > 8)
    return `Surprise dropped ${pct.toFixed(0)}% this cycle. The model is actively learning the light\u2019s structure.`;
  if (delta > 2)
    return `Modest improvement (\u2212${pct.toFixed(0)}%). The model approaches its best fit for the current trajectory.`;
  if (delta < -8)
    return `Surprise spiked \u2014 the input changed. This disruption IS the pattern detecting change; re-learning will follow.`;
  if (delta < -2)
    return `Slight increase in surprise. The input is drifting away from the learned model.`;

  // Check long-term trend
  if (surpriseHistory.length > 6) {
    const early =
      surpriseHistory.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const late =
      surpriseHistory.slice(-3).reduce((a, b) => a + b, 0) / 3;
    if (late < early * 0.5)
      return `Overall surprise has halved since the start. The system demonstrably predicts this input better than when it began.`;
  }

  return `Stable tracking. The system maintains its model with minimal correction (surprise: ${totalSurprise.toFixed(1)}).`;
}

// ---------------------------------------------------------------------------
// Phase badge metadata (for the mechanism row inside the narrative panel)
// ---------------------------------------------------------------------------
const PHASE_META: Record<
  Phase,
  { label: string; badge: string; mechanism: string }
> = {
  predict: {
    label: 'PREDICT',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    mechanism: 'Predictions flow downward through the hierarchy.',
  },
  compare: {
    label: 'COMPARE',
    badge: 'bg-red-500/15 border-red-500/30 text-red-400',
    mechanism: 'Errors computed and propagated upward.',
  },
  update: {
    label: 'UPDATE',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    mechanism: 'Models adjusted proportionally to error magnitude.',
  },
};

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
function init(): State {
  return {
    layers: Array.from({ length: 4 }, () => ({ prediction: 50, error: 0 })),
    input: 50,
    prevInput: 50,
    phase: 'predict',
    surpriseHistory: [],
    totalSurprise: 0,
    prevTotalSurprise: 0,
    cycleCount: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  if (s.phase === 'predict') {
    const input = Math.max(
      5,
      Math.min(
        95,
        50 + 30 * Math.sin(s.cycleCount * 0.15) + (Math.random() - 0.5) * 10,
      ),
    );

    const layers = s.layers.map((layer, i) => {
      const actual = i === 0 ? input : s.layers[i - 1].prediction;
      const error = actual - layer.prediction;
      return { prediction: layer.prediction, error };
    });

    const totalSurprise = layers.reduce(
      (sum, l) => sum + Math.abs(l.error),
      0,
    );

    return {
      ...s,
      layers,
      prevInput: s.input,
      input,
      phase: 'compare',
      totalSurprise,
      time,
    };
  }

  if (s.phase === 'compare') {
    const layers = s.layers.map((layer) => ({
      prediction: Math.max(
        0,
        Math.min(100, layer.prediction + layer.error * LEARNING_RATE),
      ),
      error: layer.error,
    }));

    return { ...s, layers, phase: 'update', time };
  }

  // update → predict
  const surpriseHistory = [...s.surpriseHistory, s.totalSurprise].slice(-30);
  return {
    ...s,
    phase: 'predict',
    surpriseHistory,
    prevTotalSurprise: s.totalSurprise,
    cycleCount: s.cycleCount + 1,
    time,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function PredictiveLoopViz() {
  const sim = useSimulation(init, step, 500);
  const { layers, input, phase, surpriseHistory, totalSurprise } = sim.state;
  const phaseMeta = PHASE_META[phase];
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
          Scenario: a visual cortex tracking a moving light source.
        </p>
      </div>

      {/* ── Narrative panel: What / Why / How (mechanism) ── */}
      <div className="mb-5 rounded-lg border border-slate-700/40 bg-slate-800/20 overflow-hidden">
        {/* WHAT */}
        <div className="px-4 py-2.5 border-b border-slate-700/20">
          <div className="flex items-baseline gap-2">
            <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 shrink-0">
              What
            </span>
            <p className="text-[12px] text-slate-300 leading-snug">
              {getWhat(sim.state)}
            </p>
          </div>
        </div>
        {/* WHY */}
        <div className="px-4 py-2.5 border-b border-slate-700/20">
          <div className="flex items-baseline gap-2">
            <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/70 shrink-0">
              Why
            </span>
            <p className="text-[12px] text-slate-400 leading-snug">
              {getWhy(sim.state)}
            </p>
          </div>
        </div>
        {/* HOW (phase mechanism) */}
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

      {/* ── Layer visualization ── */}
      <div className="space-y-1">
        {[...layers].reverse().map((layer, ri) => {
          const idx = layers.length - 1 - ri;
          const errAbs = Math.min(Math.abs(layer.error), 50);
          const isPositive = layer.error >= 0;
          const hasError = phase !== 'predict' || sim.state.cycleCount > 0;
          const barOpacity =
            phase === 'predict' ? 0.55 : phase === 'update' ? 0.65 : 0.45;
          const errorVisible = phase === 'compare' || phase === 'update';

          return (
            <div key={idx}>
              <div className="flex items-center gap-3">
                <div className="w-16 text-right">
                  <div className="text-[11px] text-slate-400 font-mono leading-none">
                    {LAYER_NAMES[idx]}
                  </div>
                  <div className="text-[8px] text-slate-600 leading-tight">
                    {LAYER_DESCRIPTIONS[idx]}
                  </div>
                </div>

                <div className="flex-1 relative h-8 bg-slate-800/50 rounded overflow-hidden">
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${layer.prediction}%`,
                      backgroundColor: `rgba(139, 92, 246, ${barOpacity})`,
                    }}
                  />
                  {errorVisible && hasError && errAbs > 0.5 && (
                    <div
                      className="absolute inset-y-0 rounded bar-transition"
                      style={{
                        left: isPositive
                          ? `${layer.prediction}%`
                          : `${Math.max(0, layer.prediction - errAbs)}%`,
                        width: `${errAbs}%`,
                        backgroundColor: isPositive
                          ? 'rgba(239, 68, 68, 0.35)'
                          : 'rgba(16, 185, 129, 0.35)',
                      }}
                    />
                  )}
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-[10px] text-white/60 font-mono">
                      {layer.prediction.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="w-16 text-right">
                  {errorVisible && hasError ? (
                    <span
                      className={`text-[11px] font-mono bar-transition ${
                        isPositive ? 'text-red-400/80' : 'text-emerald-400/80'
                      }`}
                    >
                      {isPositive ? '+' : ''}
                      {layer.error.toFixed(1)}
                    </span>
                  ) : (
                    <span className="text-[11px] font-mono text-slate-600">
                      &mdash;
                    </span>
                  )}
                </div>
              </div>

              {ri < layers.length - 1 && (
                <div className="flex items-center gap-3 my-0.5">
                  <div className="w-16" />
                  <div className="flex-1 flex justify-center gap-6 text-[9px]">
                    {phase === 'predict' && (
                      <span className="text-violet-400/60">
                        &#9660; predictions flow down
                      </span>
                    )}
                    {phase === 'compare' && (
                      <span className="text-red-400/60">
                        &#9650; errors flow up
                      </span>
                    )}
                    {phase === 'update' && (
                      <span className="text-emerald-400/50">
                        &#9679; adjusting models
                      </span>
                    )}
                  </div>
                  <div className="w-16" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── Input (the light) ── */}
      <div className="mt-3 pt-3 border-t border-slate-800/40">
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">
            <div className="text-[11px] text-slate-500 font-mono leading-none">
              Light
            </div>
            <div className="text-[8px] text-slate-600">position</div>
          </div>
          <div className="flex-1 relative h-8 bg-slate-800/50 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition"
              style={{
                width: `${input}%`,
                backgroundColor:
                  phase === 'compare'
                    ? 'rgba(255, 255, 255, 0.25)'
                    : 'rgba(255, 255, 255, 0.12)',
              }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[10px] text-white/50 font-mono">
                {input.toFixed(1)}
              </span>
            </div>
          </div>
          <div className="w-16 text-right">
            {phase === 'compare' && (
              <span className="text-[9px] text-white/40">&#9668; arrives</span>
            )}
          </div>
        </div>
      </div>

      {/* ── Surprise sparkline + improvement narrative ── */}
      {surpriseHistory.length > 0 && (
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
              Total Surprise
            </span>
            <span className="text-[10px] text-slate-500 font-mono">
              {totalSurprise.toFixed(1)}
            </span>
          </div>
          <div className="flex gap-px items-end h-10 mb-2">
            {surpriseHistory.map((s, i) => (
              <div
                key={i}
                className="flex-1 min-w-[4px] rounded-t bar-transition"
                style={{
                  height: `${Math.max(4, (s / maxSurprise) * 100)}%`,
                  backgroundColor: `rgba(239, 68, 68, ${0.15 + (s / maxSurprise) * 0.45})`,
                }}
              />
            ))}
          </div>

          {/* HOW IS IT BETTER */}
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

      {/* ── Legend ── */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-violet-500/50" />
          <span>Prediction</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-red-500/35" />
          <span>Under-predicted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-emerald-500/35" />
          <span>Over-predicted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-red-500/30" />
          <span>Surprise (driving force)</span>
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
