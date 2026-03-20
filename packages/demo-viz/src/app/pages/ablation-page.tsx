import { useState, useCallback } from 'react';
import { useAblationStudy } from '../hooks/use-ablation-study';
import { ComparisonTable } from '../components/ablation/comparison-table';
import { MetricBars } from '../components/ablation/metric-bars';
import { TraceDetail } from '../components/ablation/trace-detail';
import type { AblationComparison } from '@neuro-patterns/cognitive-loop';

export function AblationPage() {
  const { study } = useAblationStudy(20);
  const [selected, setSelected] = useState<string | null>(null);
  const onSelect = useCallback((slot: string) => {
    setSelected((prev) => (prev === slot ? null : slot));
  }, []);

  if (!study) {
    return (
      <div className="flex items-center justify-center h-screen">
        <p className="text-text-muted text-sm">Running ablation study...</p>
      </div>
    );
  }

  const comparisons = study.compare();
  const selectedAblation = selected
    ? study.ablations.find((a) => a.removedSlots[0] === selected)
    : null;

  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <header className="shrink-0 border-b border-border-subtle px-6 py-4">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-semibold text-text-primary">
            Ablation Study
          </h2>
          <span className="text-xs font-mono px-2 py-1 rounded-full bg-synapse-700/20 text-synapse-300">
            {study.ablations.length + 1} configs
          </span>
        </div>
        <p className="text-sm text-text-secondary mt-1">
          Systematically remove each pattern and measure behavioral impact.
          Green = negligible, yellow = moderate, red = high impact.
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        <ComparisonTable
          comparisons={comparisons}
          selected={selected}
          onSelect={onSelect}
        />

        <MetricBars
          baseline={study.baseline.metrics}
          comparisons={comparisons}
        />

        {selectedAblation && (
          <TraceDetail
            baseline={study.baseline}
            ablation={selectedAblation}
          />
        )}
      </div>
    </div>
  );
}
