import { useSimulation } from '../use-simulation';
import { Controls } from '../controls';

interface Layer {
  prediction: number;
  error: number;
}

interface State {
  layers: Layer[];
  input: number;
  time: number;
}

const LAYER_NAMES = ['Sensory', 'Feature', 'Object', 'Context'];
const LEARNING_RATE = 0.15;

function init(): State {
  return {
    layers: Array.from({ length: 4 }, () => ({ prediction: 50, error: 0 })),
    input: 50,
    time: 0,
  };
}

function step(s: State): State {
  const time = s.time + 1;
  // Input follows a sine wave with noise to show prediction convergence
  const input = Math.max(
    5,
    Math.min(
      95,
      50 + 30 * Math.sin(time * 0.15) + (Math.random() - 0.5) * 10
    )
  );

  // Bottom-up error computation + top-down prediction update
  const layers = s.layers.map((layer, i) => {
    const actual = i === 0 ? input : s.layers[i - 1].prediction;
    const error = actual - layer.prediction;
    return {
      prediction: Math.max(0, Math.min(100, layer.prediction + error * LEARNING_RATE)),
      error,
    };
  });

  return { layers, input, time };
}

export function PredictiveLoopViz() {
  const sim = useSimulation(init, step);

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Predictive Loop</h2>
        <p className="text-sm text-slate-400 mt-2 leading-relaxed">
          Each layer generates top-down predictions and computes bottom-up
          errors. Predictions converge toward input through iterative
          error-correction.
        </p>
      </div>

      {/* Layers rendered top-down (highest abstraction at top) */}
      <div className="space-y-2">
        {[...sim.state.layers].reverse().map((layer, ri) => {
          const idx = sim.state.layers.length - 1 - ri;
          const errAbs = Math.min(Math.abs(layer.error), 50);
          const isPositive = layer.error >= 0;

          return (
            <div key={idx}>
              <div className="flex items-center gap-3">
                <span className="text-[11px] text-slate-500 w-14 text-right font-mono">
                  {LAYER_NAMES[idx]}
                </span>
                <div className="flex-1 relative h-7 bg-slate-800/60 rounded overflow-hidden">
                  {/* Prediction bar */}
                  <div
                    className="absolute inset-y-0 left-0 rounded bar-transition"
                    style={{
                      width: `${layer.prediction}%`,
                      backgroundColor: 'rgba(139, 92, 246, 0.5)',
                    }}
                  />
                  {/* Error overlay */}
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
                  {/* Value label */}
                  <div className="absolute inset-0 flex items-center px-2">
                    <span className="text-[10px] text-white/70 font-mono">
                      {layer.prediction.toFixed(1)}
                    </span>
                  </div>
                </div>
                <div className="w-16 text-right">
                  <span
                    className={`text-[11px] font-mono ${
                      isPositive ? 'text-red-400/80' : 'text-emerald-400/80'
                    }`}
                  >
                    {isPositive ? '+' : ''}
                    {layer.error.toFixed(1)}
                  </span>
                </div>
              </div>
              {/* Flow arrow between layers */}
              {ri < sim.state.layers.length - 1 && (
                <div className="flex items-center gap-3 my-0.5">
                  <div className="w-14" />
                  <div className="flex-1 flex justify-center gap-8 text-[9px]">
                    <span className="text-violet-400/50">prediction</span>
                    <span className="text-red-400/40">error</span>
                  </div>
                  <div className="w-16" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Input signal */}
      <div className="mt-4 pt-4 border-t border-slate-800/50">
        <div className="flex items-center gap-3">
          <span className="text-[11px] text-slate-500 w-14 text-right font-mono">
            Input
          </span>
          <div className="flex-1 relative h-7 bg-slate-800/60 rounded overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 rounded bar-transition"
              style={{
                width: `${sim.state.input}%`,
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
              }}
            />
            <div className="absolute inset-0 flex items-center px-2">
              <span className="text-[10px] text-white/50 font-mono">
                {sim.state.input.toFixed(1)}
              </span>
            </div>
          </div>
          <div className="w-16" />
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex items-center gap-4 text-[10px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-violet-500/50" />
          <span>Prediction</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-red-500/35" />
          <span>Positive error (under-predicting)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2 rounded-sm bg-emerald-500/35" />
          <span>Negative error (over-predicting)</span>
        </div>
      </div>

      <Controls sim={sim as ReturnType<typeof useSimulation>} />
    </div>
  );
}
