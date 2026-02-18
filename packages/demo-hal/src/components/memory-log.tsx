import type { HalStageStates } from '../domain/types';

interface MemoryLogProps {
  memory: HalStageStates['memory'];
}

export function MemoryLog({ memory }: MemoryLogProps) {
  const fillPct = (memory.bufferSize / memory.bufferCapacity) * 100;

  return (
    <div className="flex flex-col gap-1">
      <h3
        className="text-[9px] font-mono uppercase tracking-widest"
        style={{ color: 'var(--color-text-dim)' }}
      >
        Memory Buffer
      </h3>
      <div className="flex justify-between text-[8px] font-mono">
        <span style={{ color: 'var(--color-text-dim)' }}>
          {memory.bufferSize}/{memory.bufferCapacity}
        </span>
        <span style={{ color: 'var(--color-text-dim)' }}>
          replay: {memory.lastReplaySize}
        </span>
      </div>
      <div
        className="w-full h-1 rounded-full"
        style={{ backgroundColor: 'var(--color-bg-bar)' }}
      >
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${fillPct}%`,
            backgroundColor: 'var(--color-ch-ach)',
          }}
        />
      </div>
      {memory.recentEvents.length > 0 && (
        <div className="flex gap-1 flex-wrap mt-0.5">
          {memory.recentEvents.map((val, i) => (
            <span
              key={i}
              className="text-[7px] font-mono px-1 rounded"
              style={{
                backgroundColor: 'var(--color-bg-bar)',
                color: 'var(--color-text-dim)',
              }}
            >
              {val.toFixed(0)}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
