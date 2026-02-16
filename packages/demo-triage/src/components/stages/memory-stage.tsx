import type { MemoryStageState } from '../../pipeline/create-pipeline';

interface Props {
  data: MemoryStageState | null;
}

export function MemoryStage({ data }: Props) {
  if (!data) {
    return (
      <p className="text-[10px] text-text-secondary italic">
        Awaiting input...
      </p>
    );
  }

  const fillPct = (data.bufferSize / data.bufferCapacity) * 100;

  return (
    <div className="flex flex-col gap-2 text-xs">
      {/* Buffer fill */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between text-[10px]">
          <span className="text-text-secondary">Buffer</span>
          <span className="font-mono">
            {data.bufferSize}/{data.bufferCapacity}
          </span>
        </div>
        <div className="h-2 rounded-full bg-bg-secondary overflow-hidden">
          <div
            className="h-full rounded-full bg-stage-memory transition-all duration-300"
            style={{ width: `${fillPct}%` }}
          />
        </div>
      </div>

      {/* Recent traces */}
      {data.recentTraces.length > 0 && (
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] text-text-secondary">Recent traces</span>
          <div className="flex gap-1 flex-wrap">
            {data.recentTraces.map((t, i) => (
              <span
                key={i}
                className="px-1.5 py-0.5 rounded bg-stage-memory/15 text-[10px] font-mono"
              >
                {t.toFixed(0)}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Replay indicator */}
      {data.lastReplaySize > 0 && (
        <div className="text-[10px] text-stage-memory font-medium">
          Replayed {data.lastReplaySize} traces
        </div>
      )}
    </div>
  );
}
