import type { Signal } from '@neuro-patterns/cognitive-loop';

interface SignalBusVizProps {
  signals: readonly Signal<number>[];
}

const stageColors: Record<string, string> = {
  perceive: 'bg-axon-600',
  predict: 'bg-neural-500',
  surprise: 'bg-synapse-500',
  broadcast: 'bg-neural-400',
  act: 'bg-axon-400',
};

export function SignalBusViz({ signals }: SignalBusVizProps) {
  return (
    <div className="space-y-1.5">
      <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">
        Signal Bus
      </h3>
      {signals.map((sig, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-xs font-mono text-text-muted w-20 truncate">
            {sig.source}
          </span>
          <span className="text-xs text-text-muted w-16">{sig.stage}</span>
          <div className="flex-1 h-4 bg-surface rounded overflow-hidden">
            <div
              className={`h-full rounded transition-all ${stageColors[sig.stage] ?? 'bg-neural-700'}`}
              style={{ width: `${sig.salience * 100}%` }}
            />
          </div>
          <span className="text-xs font-mono text-text-muted w-10 text-right">
            {sig.salience.toFixed(2)}
          </span>
        </div>
      ))}
    </div>
  );
}
