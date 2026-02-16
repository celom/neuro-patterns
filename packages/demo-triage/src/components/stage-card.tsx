import type { ReactNode } from 'react';

const STAGE_COLORS: Record<string, string> = {
  repertoire: 'border-stage-repertoire/50 bg-stage-repertoire/5',
  pandemonium: 'border-stage-pandemonium/50 bg-stage-pandemonium/5',
  workspace: 'border-stage-workspace/50 bg-stage-workspace/5',
  memory: 'border-stage-memory/50 bg-stage-memory/5',
  predictor: 'border-stage-predictor/50 bg-stage-predictor/5',
  observer: 'border-stage-observer/50 bg-stage-observer/5',
  dial: 'border-stage-dial/50 bg-stage-dial/5',
  narrative: 'border-stage-narrative/50 bg-stage-narrative/5',
  counterfactual: 'border-stage-counterfactual/50 bg-stage-counterfactual/5',
  stance: 'border-stage-stance/50 bg-stage-stance/5',
};

const STAGE_LABELS: Record<string, string> = {
  repertoire: 'Adaptive Repertoire',
  pandemonium: 'Pandemonium Engine',
  workspace: 'Global Workspace',
  memory: 'Memory Consolidation',
  predictor: 'Predictive Loop',
  observer: 'Observer',
  dial: 'Neuromodulatory Dial',
  narrative: 'Narrative Self',
  counterfactual: 'Counterfactual Engine',
  stance: 'Intentional Stance',
};

const STAGE_DOT_COLORS: Record<string, string> = {
  repertoire: 'bg-stage-repertoire',
  pandemonium: 'bg-stage-pandemonium',
  workspace: 'bg-stage-workspace',
  memory: 'bg-stage-memory',
  predictor: 'bg-stage-predictor',
  observer: 'bg-stage-observer',
  dial: 'bg-stage-dial',
  narrative: 'bg-stage-narrative',
  counterfactual: 'bg-stage-counterfactual',
  stance: 'bg-stage-stance',
};

interface StageCardProps {
  stage: string;
  active?: boolean;
  children: ReactNode;
}

export function StageCard({ stage, active, children }: StageCardProps) {
  const colorClass = STAGE_COLORS[stage] ?? 'border-border-default bg-bg-card';
  const dotColor = STAGE_DOT_COLORS[stage] ?? 'bg-text-secondary';
  const label = STAGE_LABELS[stage] ?? stage;

  return (
    <div
      className={`rounded-lg border p-3 flex flex-col gap-2 transition-all duration-200 min-w-0 ${colorClass} ${
        active ? 'animate-[pulse-stage_0.6s_ease-in-out]' : ''
      }`}
    >
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${dotColor}`} />
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          {label}
        </h3>
      </div>
      <div className="flex-1">{children}</div>
    </div>
  );
}
