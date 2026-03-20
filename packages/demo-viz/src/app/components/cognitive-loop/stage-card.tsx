interface StageCardProps {
  name: string;
  index: number;
  value: string;
  salience: number;
  active: boolean;
  detail?: string;
}

function salienceColor(s: number): string {
  if (s >= 0.7) return 'border-synapse-500 bg-synapse-950/30';
  if (s >= 0.4) return 'border-neural-500 bg-neural-950/30';
  return 'border-axon-700 bg-axon-950/20';
}

function salienceBadgeColor(s: number): string {
  if (s >= 0.7) return 'bg-synapse-700/30 text-synapse-300';
  if (s >= 0.4) return 'bg-neural-700/30 text-neural-300';
  return 'bg-axon-700/30 text-axon-300';
}

export function StageCard({ name, index, value, salience, active, detail }: StageCardProps) {
  return (
    <div
      className={`border-l-3 rounded-lg px-4 py-3 transition-all ${
        active ? salienceColor(salience) : 'border-border-subtle bg-surface-raised opacity-40'
      }`}
    >
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-text-muted">{index + 1}</span>
          <span className="text-sm font-medium text-text-primary">{name}</span>
        </div>
        {active && (
          <span className={`text-xs font-mono px-2 py-0.5 rounded-full ${salienceBadgeColor(salience)}`}>
            {salience.toFixed(2)}
          </span>
        )}
      </div>
      <div className="font-mono text-xs text-text-secondary truncate">{value}</div>
      {detail && (
        <div className="text-xs text-text-muted mt-1">{detail}</div>
      )}
    </div>
  );
}
