import type { AblationComparison, AblationMetrics } from '@neuro-patterns/cognitive-loop';

interface MetricBarsProps {
  baseline: AblationMetrics;
  comparisons: AblationComparison[];
}

const displayMetrics: { key: keyof AblationMetrics; label: string; max: number }[] = [
  { key: 'broadcastRate', label: 'Broadcast Rate', max: 1 },
  { key: 'meanSalience', label: 'Mean Salience', max: 1 },
  { key: 'actionDrift', label: 'Action Drift', max: 0 }, // auto-scale
  { key: 'predictionErrorMean', label: 'Prediction Error', max: 0 },
];

function barColor(i: number): string {
  const colors = [
    'bg-neural-500', 'bg-synapse-500', 'bg-axon-500',
    'bg-neural-400', 'bg-synapse-400', 'bg-axon-400',
    'bg-neural-600', 'bg-synapse-600',
  ];
  return colors[i % colors.length];
}

export function MetricBars({ baseline, comparisons }: MetricBarsProps) {
  return (
    <div className="space-y-6">
      <h3 className="text-sm font-medium text-text-secondary">Metric Comparison</h3>
      {displayMetrics.map(({ key, label, max: fixedMax }) => {
        const allValues = [baseline[key], ...comparisons.map((c) => c.ablated[key])];
        const scale = fixedMax || Math.max(...allValues, 0.01);

        return (
          <div key={key}>
            <div className="text-xs text-text-muted mb-2">{label}</div>
            <div className="space-y-1">
              {/* Baseline */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-text-muted w-28 truncate">full</span>
                <div className="flex-1 h-5 bg-surface rounded overflow-hidden">
                  <div
                    className="h-full bg-axon-600 rounded transition-all"
                    style={{ width: `${Math.min((baseline[key] / scale) * 100, 100)}%` }}
                  />
                </div>
                <span className="text-xs font-mono text-text-muted w-14 text-right">
                  {baseline[key].toFixed(3)}
                </span>
              </div>
              {/* Ablations */}
              {comparisons.map((cmp, i) => (
                <div key={cmp.slot} className="flex items-center gap-2">
                  <span className="text-xs font-mono text-text-muted w-28 truncate">
                    no-{cmp.slot}
                  </span>
                  <div className="flex-1 h-5 bg-surface rounded overflow-hidden">
                    <div
                      className={`h-full rounded transition-all ${barColor(i)}`}
                      style={{ width: `${Math.min((cmp.ablated[key] / scale) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono text-text-muted w-14 text-right">
                    {cmp.ablated[key].toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
