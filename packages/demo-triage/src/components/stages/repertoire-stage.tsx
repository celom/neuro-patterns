import type { RepertoireStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: RepertoireStageState | null;
}

export function RepertoireStage({ data }: Props) {
  if (!data) {
    return <Empty />;
  }

  return (
    <div className="flex flex-col gap-2 text-xs">
      {data.members.map((m) => (
        <div key={m.id} className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <span className="text-text-secondary truncate max-w-[100px]">
              {m.id}
            </span>
            <span className="font-mono">{m.output.toFixed(1)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-stage-repertoire transition-all duration-300"
              style={{ width: `${Math.min(100, m.output)}%` }}
            />
          </div>
        </div>
      ))}
      <div className="flex justify-between text-[10px] text-text-secondary pt-1 border-t border-border-default">
        <span>Aggregate: {data.aggregateScore.toFixed(1)}</span>
        <span>Disagree: {data.disagreement.toFixed(1)}</span>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <p className="text-[10px] text-text-secondary italic">Awaiting input...</p>
  );
}
