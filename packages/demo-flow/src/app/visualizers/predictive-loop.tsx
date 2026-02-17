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
  phase: Phase;
  surpriseHistory: number[];
  totalSurprise: number;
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

const PHASE_INFO: Record<
  Phase,
  {
    label: string;
    badge: string;
    color: string;
    borderColor: string;
    textColor: string;
    description: string;
    detail: string;
  }
> = {
  predict: {
    label: 'PREDICT',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    color: 'rgba(139, 92, 246, 0.08)',
    borderColor: 'rgba(139, 92, 246, 0.2)',
    textColor: 'rgb(167, 139, 250)',
    description: 'Each layer generates what it expects to see below.',
    detail:
      'Higher layers encode abstract expectations (\"there is a face here\") and send them downward as concrete predictions (\"these pixels should be skin-toned\"). This top-down flow IS the brain\'s best guess about reality.',
  },
  compare: {
    label: 'COMPARE',
    badge: 'bg-red-500/15 border-red-500/30 text-red-400',
    color: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.2)',
    textColor: 'rgb(248, 113, 113)',
    description: 'Reality arrives. The difference is prediction error.',
    detail:
      'Only the ERRORS propagate upward — correct predictions are silenced. This is why the pattern exists: transmitting only surprises is vastly more efficient than transmitting raw data. The brain is an error-correction machine.',
  },
  update: {
    label: 'UPDATE',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    color: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.2)',
    textColor: 'rgb(52, 211, 153)',
    description: 'Each layer adjusts its model to reduce future surprise.',
    detail:
      'Large surprises drive large updates; small surprises mean the model is already good. Over time, total surprise decreases — this IS learning. The system converges toward a model that predicts its input well.',
  },
};

function init(): State {
  return {
    layers: Array.from({ length: 4 }, () => ({ prediction: 50, error: 0 })),
    input: 50,
    phase: 'predict',
    surpriseHistory: [],
    totalSurprise: 0,
    cycleCount: 0,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;

  if (s.phase === 'predict') {
    // → COMPARE: new input arrives, compute errors (but don't learn yet)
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

    const totalSurprise = layers.reduce((sum, l) => sum + Math.abs(l.error), 0);

    return { ...s, layers, input, phase: 'compare', totalSurprise, time };
  }

  if (s.phase === 'compare') {
    // → UPDATE: apply learning to predictions
    const layers = s.layers.map((layer) => ({
      prediction: Math.max(
        0,
        Math.min(100, layer.prediction + layer.error * LEARNING_RATE),
      ),
      error: layer.error,
    }));

    return { ...s, layers, phase: 'update', time };
  }

  // update → predict: cycle complete, record surprise, ready for next
  const surpriseHistory = [...s.surpriseHistory, s.totalSurprise].slice(-30);
  return {
    ...s,
    phase: 'predict',
    surpriseHistory,
    cycleCount: s.cycleCount + 1,
    time,
  };
}

function getSurpriseInsight(
  surpriseHistory: number[],
  totalSurprise: number,
): string {
  if (surpriseHistory.length < 3) return 'Gathering initial observations...';
  const recent = surpriseHistory.slice(-5);
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const earlier = surpriseHistory.slice(
    0,
    Math.max(1, surpriseHistory.length - 5),
  );
  const earlierAvg = earlier.reduce((a, b) => a + b, 0) / earlier.length;

  if (avg < 15)
    return 'The system has learned this input pattern well. Predictions closely match reality.';
  if (avg < earlierAvg * 0.7)
    return 'Surprise is decreasing — the internal model is improving with each cycle.';
  if (totalSurprise > 40)
    return 'High surprise: the input has shifted. The model must adapt its predictions.';
  return 'The system is actively refining its predictions through error-correction.';
}

export function PredictiveLoopViz() {
  const sim = useSimulation(init, step, 500);
  const { layers, input, phase, surpriseHistory, totalSurprise } = sim.state;
  const phaseInfo = PHASE_INFO[phase];
  const maxSurprise = Math.max(...surpriseHistory, 1);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Predictive Loop</h2>
        <p className="text-[13px] text-slate-400 mt-2 leading-relaxed italic">
          &quot;The brain does not passively receive sensory data. It actively
          predicts what it will experience, and only transmits the differences —
          the surprises.&quot;
        </p>
      </div>

      {/* Phase indicator — the WHY panel */}
      <div
        className="mb-6 px-4 py-3 h-26 rounded-lg border bar-transition"
        style={{
          backgroundColor: phaseInfo.color,
          borderColor: phaseInfo.borderColor,
        }}
      >
        <div className="flex items-center gap-2 mb-1.5">
          <span
            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${phaseInfo.badge}`}
          >
            {phaseInfo.label}
          </span>
          <span
            className="text-[12px] font-medium"
            style={{ color: phaseInfo.textColor }}
          >
            {phaseInfo.description}
          </span>
        </div>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          {phaseInfo.detail}
        </p>
      </div>

      {/* Layers rendered top-down (highest abstraction at top) */}
      <div className="space-y-1">
        {[...layers].reverse().map((layer, ri) => {
          const idx = layers.length - 1 - ri;
          const errAbs = Math.min(Math.abs(layer.error), 50);
          const isPositive = layer.error >= 0;
          const hasError = phase !== 'predict' || sim.state.cycleCount > 0;

          // Highlight intensity per phase
          const barOpacity =
            phase === 'predict' ? 0.55 : phase === 'update' ? 0.65 : 0.45;
          const errorVisible = phase === 'compare' || phase === 'update';

          return (
            <div key={idx}>
              <div className="flex items-center gap-3">
                {/* Layer label with cortical grounding */}
                <div className="w-16 text-right">
                  <div className="text-[11px] text-slate-400 font-mono leading-none">
                    {LAYER_NAMES[idx]}
                  </div>
                  <div className="text-[8px] text-slate-600 leading-tight">
                    {LAYER_DESCRIPTIONS[idx]}
                  </div>
                </div>

                {/* Prediction bar */}
                <div className="flex-1 relative h-8 bg-slate-800/50 rounded overflow-hidden">
                  {/* The prediction (the bet) */}
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${layer.prediction}%`,
                      backgroundColor: `rgba(139, 92, 246, ${barOpacity})`,
                    }}
                  />
                  {/* Error overlay (visible during compare/update) */}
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
                  {/* Value label */}
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-[10px] text-white/60 font-mono">
                      {layer.prediction.toFixed(1)}
                    </span>
                  </div>
                </div>

                {/* Error value */}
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
                      —
                    </span>
                  )}
                </div>
              </div>

              {/* Flow arrow between layers — direction depends on phase */}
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

      {/* Input signal */}
      <div className="mt-3 pt-3 border-t border-slate-800/40">
        <div className="flex items-center gap-3">
          <div className="w-16 text-right">
            <div className="text-[11px] text-slate-500 font-mono leading-none">
              Input
            </div>
            <div className="text-[8px] text-slate-600">sensory data</div>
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

      {/* Surprise over time — THE DRIVING FORCE */}
      {surpriseHistory.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
              Total Surprise Over Time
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
          <p className="text-[11px] text-slate-500 leading-relaxed italic">
            {getSurpriseInsight(surpriseHistory, totalSurprise)}
          </p>
        </div>
      )}

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-violet-500/50" />
          <span>Prediction (the bet)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-red-500/35" />
          <span>Surprise: under-predicted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-emerald-500/35" />
          <span>Surprise: over-predicted</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-red-500/30" />
          <span>Total surprise (driving force)</span>
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
