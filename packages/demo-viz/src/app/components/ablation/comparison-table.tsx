import type { AblationComparison, AblationMetrics } from '@neuro-patterns/cognitive-loop';

interface ComparisonTableProps {
  comparisons: AblationComparison[];
  selected: string | null;
  onSelect: (slot: string) => void;
}

const metricKeys: (keyof AblationMetrics)[] = [
  'actionVariance',
  'predictionErrorMean',
  'broadcastRate',
  'divergenceCount',
  'meanSalience',
  'actionDrift',
];

const metricLabels: Record<keyof AblationMetrics, string> = {
  actionVariance: 'Action Var',
  predictionErrorMean: 'Pred Error',
  broadcastRate: 'Broadcast',
  divergenceCount: 'Divergences',
  meanSalience: 'Salience',
  actionDrift: 'Drift',
};

function deltaColor(delta: number): string {
  const abs = Math.abs(delta);
  if (abs < 0.05) return 'text-axon-400';
  if (abs < 0.3) return 'text-neural-400';
  return 'text-synapse-400';
}

function deltaBg(delta: number): string {
  const abs = Math.abs(delta);
  if (abs < 0.05) return '';
  if (abs < 0.3) return 'bg-neural-700/10';
  return 'bg-synapse-700/10';
}

function formatDelta(d: number): string {
  if (Math.abs(d) < 0.001) return '—';
  const sign = d > 0 ? '+' : '';
  return `${sign}${d.toFixed(3)}`;
}

export function ComparisonTable({ comparisons, selected, onSelect }: ComparisonTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-border-subtle">
            <th className="text-left py-2 px-3 text-text-muted font-medium">Removed Pattern</th>
            {metricKeys.map((k) => (
              <th key={k} className="text-right py-2 px-3 text-text-muted font-medium">
                {metricLabels[k]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {comparisons.map((cmp) => (
            <tr
              key={cmp.slot}
              onClick={() => onSelect(cmp.slot)}
              className={`border-b border-border-subtle cursor-pointer transition-colors ${
                selected === cmp.slot
                  ? 'bg-neural-700/15'
                  : 'hover:bg-surface-overlay'
              }`}
            >
              <td className="py-2 px-3 font-mono text-text-primary">{cmp.slot}</td>
              {metricKeys.map((k) => (
                <td
                  key={k}
                  className={`py-2 px-3 text-right font-mono ${deltaColor(cmp.deltas[k])} ${deltaBg(cmp.deltas[k])}`}
                >
                  {formatDelta(cmp.deltas[k])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
