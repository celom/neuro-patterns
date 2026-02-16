import type { PandemoniumStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: PandemoniumStageState | null;
}

export function PandemoniumStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  const sorted = [...data.bids].sort((a, b) => b.strength - a.strength);

  return (
    <div className="flex flex-col gap-1.5 text-xs">
      {sorted.map((bid, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="flex-1 h-1.5 rounded-full bg-bg-secondary overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                i === 0 ? 'bg-stage-pandemonium' : 'bg-stage-pandemonium/40'
              }`}
              style={{ width: `${Math.min(100, bid.output)}%` }}
            />
          </div>
          <span className="font-mono text-[10px] w-6 text-right">
            {bid.output.toFixed(0)}
          </span>
          {i === 0 && (
            <span className="text-[10px] text-stage-pandemonium font-semibold">
              W
            </span>
          )}
        </div>
      ))}
      {data.winnerOutput !== null && (
        <div className="text-[10px] text-text-secondary pt-1 border-t border-border-default">
          Winner: {data.winnerOutput.toFixed(1)}
        </div>
      )}
    </div>
  );
}
