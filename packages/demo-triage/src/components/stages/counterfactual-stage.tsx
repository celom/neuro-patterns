import type { CounterfactualStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: CounterfactualStageState | null;
}

export function CounterfactualStage({ data }: Props) {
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
        <span className="text-text-secondary">Scenarios</span>
        <span className="font-mono">{data.scenarioCount}</span>
      </div>
      <div className="flex justify-between">
        <span className="text-text-secondary">Top Contrast</span>
        <span className="font-mono">{data.topContrastiveValue.toFixed(2)}</span>
      </div>

      {data.outcomes.length > 0 && (
        <div className="flex flex-col gap-1 pt-1 border-t border-border-default">
          {data.outcomes.slice(0, 3).map((o, i) => (
            <div key={i} className="flex items-center gap-1">
              <div className="h-1 flex-1 rounded-full bg-bg-secondary overflow-hidden">
                <div
                  className="h-full rounded-full bg-stage-counterfactual transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (o.contrastiveValue / Math.max(data.topContrastiveValue, 1)) * 100)}%`,
                  }}
                />
              </div>
              <span className="text-[10px] font-mono text-text-secondary w-8 text-right">
                {o.contrastiveValue.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
