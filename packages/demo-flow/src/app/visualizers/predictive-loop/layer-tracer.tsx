import {
  ERROR_REFS,
  getLayerTrace,
  LAYER_COUNT,
  LAYER_DESCS,
  LAYER_NAMES,
  mag,
  type State,
} from './utils';

/**
 *
 */
export function LayerTracer({ state }: { state: State }) {
  const { trace, phase, cycleCount } = state;
  const hasError = phase !== 'predict' || cycleCount > 0;
  const errorVisible = phase === 'compare' || phase === 'update';

  return (
    <div className="space-y-0.5">
      {Array.from({ length: LAYER_COUNT }, (_, reverseIdx) => {
        const layerIdx = LAYER_COUNT - 1 - reverseIdx;
        const layer = getLayerTrace(trace, layerIdx);
        const norm = Math.min(1, layer.errorMag / ERROR_REFS[layerIdx]);
        const barColor =
          norm < 0.3
            ? 'rgba(16, 185, 129, 0.4)'
            : norm < 0.6
              ? 'rgba(251, 191, 36, 0.4)'
              : 'rgba(239, 68, 68, 0.4)';

        return (
          <div key={layerIdx}>
            <div className="flex items-center gap-3">
              <div className="w-20 text-right">
                <div className="text-[11px] text-slate-400 font-mono leading-none">
                  {LAYER_NAMES[layerIdx]}
                </div>
                <div className="text-[8px] text-slate-600 leading-tight">
                  {LAYER_DESCS[layerIdx]}
                </div>
              </div>

              <div className="flex-1 relative h-6 bg-slate-800/50 rounded overflow-hidden">
                {errorVisible && hasError && (
                  <div
                    className="absolute inset-y-0 left-0 rounded transition-all duration-300"
                    style={{
                      width: `${norm * 100}%`,
                      backgroundColor: barColor,
                    }}
                  />
                )}
                <div className="absolute inset-0 flex items-center px-2 justify-between">
                  {errorVisible && hasError ? (
                    <>
                      <span className="text-[9px] text-white/40 font-mono">
                        err: {layer.errorMag.toFixed(1)}
                      </span>
                      {layerIdx === 0 && (
                        <span className="text-[8px] text-white/25 font-mono">
                          ({layer.prediction.x.toFixed(0)},{' '}
                          {layer.prediction.y.toFixed(0)})
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[9px] font-mono text-slate-600">
                      {layerIdx === 0
                        ? `pred: (${layer.prediction.x.toFixed(0)}, ${layer.prediction.y.toFixed(0)})`
                        : `pred: ${mag(layer.prediction).toFixed(1)}`}
                    </span>
                  )}
                </div>
              </div>

              <div className="w-10 text-right">
                {errorVisible && hasError ? (
                  <span
                    className={`text-[10px] font-mono transition-all duration-300 ${
                      norm > 0.6
                        ? 'text-red-400/80'
                        : norm > 0.3
                          ? 'text-amber-400/70'
                          : 'text-emerald-400/70'
                    }`}
                  >
                    {layer.errorMag.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-slate-600">
                    &mdash;
                  </span>
                )}
              </div>
            </div>

            {/* Flow arrows between layers */}
            {reverseIdx < LAYER_COUNT - 1 && (
              <div className="flex items-center gap-3 my-0.5">
                <div className="w-20" />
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
                <div className="w-10" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
