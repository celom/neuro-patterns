import { useState, useCallback } from 'react';
import type { AblationResult } from '@neuro-patterns/cognitive-loop';
import { PipelineFlow } from '../cognitive-loop/pipeline-flow';
import { TickSlider } from '../cognitive-loop/tick-slider';

interface TraceDetailProps {
  baseline: AblationResult<number>;
  ablation: AblationResult<number>;
}

export function TraceDetail({ baseline, ablation }: TraceDetailProps) {
  const [tick, setTick] = useState(0);
  const onTickChange = useCallback((t: number) => setTick(t), []);
  const max = Math.min(baseline.traces.length, ablation.traces.length) - 1;
  const safeTick = Math.min(tick, max);

  return (
    <div className="border border-border-subtle rounded-lg overflow-hidden">
      <div className="px-4 py-3 bg-surface-raised border-b border-border-subtle">
        <h3 className="text-sm font-medium text-text-primary">
          Side-by-side: <span className="text-axon-400">full</span> vs{' '}
          <span className="text-synapse-400">{ablation.configName}</span>
        </h3>
      </div>

      <div className="grid grid-cols-2 gap-4 p-4">
        <div>
          <div className="text-xs font-medium text-axon-400 mb-2">Baseline (full)</div>
          <PipelineFlow trace={baseline.traces[safeTick]} />
        </div>
        <div>
          <div className="text-xs font-medium text-synapse-400 mb-2">{ablation.configName}</div>
          <PipelineFlow trace={ablation.traces[safeTick]} />
        </div>
      </div>

      <TickSlider max={max} value={safeTick} onChange={onTickChange} />
    </div>
  );
}
