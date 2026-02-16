import type { ObserverStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: ObserverStageState | null;
}

export function ObserverStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-xs">
      <div className="flex justify-between">
        <span className="text-text-secondary">Divergences</span>
        <span className="font-mono">{data.divergenceCount}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-text-secondary">Avg Magnitude</span>
        <span className="font-mono">{data.avgMagnitude.toFixed(2)}</span>
      </div>

      {/* Magnitude bar */}
      <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
        <div
          className="h-full rounded-full bg-stage-observer transition-all duration-300"
          style={{
            width: `${Math.min(100, data.avgMagnitude)}%`,
          }}
        />
      </div>

      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>Reports: {data.reportsCount}</span>
        <span>Obs: {data.observationsCount}</span>
      </div>

      {data.lastModulation !== null && (
        <div className="text-[10px] text-stage-observer font-medium">
          Modulation: {data.lastModulation.toFixed(2)}
        </div>
      )}
    </div>
  );
}
