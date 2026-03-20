import { useState, useCallback } from 'react';
import { useCognitiveLoop } from '../hooks/use-cognitive-loop';
import { PipelineFlow } from '../components/cognitive-loop/pipeline-flow';
import { TickSlider } from '../components/cognitive-loop/tick-slider';
import { SignalBusViz } from '../components/cognitive-loop/signal-bus-viz';

export function CognitiveLoopPage() {
  const { traces } = useCognitiveLoop(30);
  const [tick, setTick] = useState(0);
  const onTickChange = useCallback((t: number) => setTick(t), []);

  if (traces.length === 0) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-text-muted text-sm">Running cognitive loop...</p>
      </div>
    );
  }

  const trace = traces[tick];

  return (
    <div className="flex flex-col h-screen">
      <header className="shrink-0 border-b border-border-subtle px-6 py-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-semibold text-text-primary">
            Cognitive Loop
          </h2>
          <span className="text-xs font-mono px-2 py-1 rounded-full bg-neural-700/20 text-neural-300">
            {traces.length} ticks
          </span>
        </div>
        <p className="text-sm text-text-secondary mt-1">
          One tick = one cognitive cycle. Scrub through to watch the 11-stage pipeline process each moment.
        </p>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
          {/* Pipeline flow */}
          <div className="lg:col-span-2">
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-sm font-medium text-text-secondary">Pipeline</h3>
              <span className="text-xs font-mono text-text-muted">
                tick {trace.tickNumber} | {trace.durationMs}ms
              </span>
            </div>
            <PipelineFlow trace={trace} />
          </div>

          {/* Signal bus + summary */}
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-medium text-text-secondary mb-3">Tick Summary</h3>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Percept" value={`${trace.percept}`} />
                <Stat label="Action" value={`${trace.action}`} />
                <Stat label="Prediction" value={trace.prediction !== null ? `${trace.prediction}` : '—'} />
                <Stat label="Broadcast" value={trace.broadcast ? `${trace.broadcast.content}` : '—'} />
                <Stat label="Salience" value={trace.appraisal?.salience.toFixed(2) ?? '—'} />
                <Stat label="Divergences" value={`${trace.divergences.length}`} />
              </div>
            </div>

            <SignalBusViz signals={trace.signals} />
          </div>
        </div>
      </div>

      <TickSlider max={traces.length - 1} value={tick} onChange={onTickChange} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface-raised rounded-lg px-3 py-2">
      <div className="text-xs text-text-muted">{label}</div>
      <div className="text-sm font-mono text-text-primary">{value}</div>
    </div>
  );
}
