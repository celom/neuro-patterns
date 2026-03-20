import type { TickTrace } from '@neuro-patterns/cognitive-loop';
import { StageCard } from './stage-card';

interface PipelineFlowProps {
  trace: TickTrace<number>;
}

interface StageData {
  name: string;
  value: string;
  salience: number;
  active: boolean;
  detail?: string;
}

function extractStages(t: TickTrace<number>): StageData[] {
  return [
    {
      name: 'Perceive',
      value: `${t.percept}`,
      salience: 0.5,
      active: true,
    },
    {
      name: 'Predict',
      value: t.prediction !== null ? `${t.prediction}` : 'skip',
      salience: 0.5,
      active: t.prediction !== null && t.prediction !== t.percept,
      detail: t.predictionErrors?.length
        ? `errors: [${t.predictionErrors.map((e) => typeof e === 'number' ? e.toFixed(2) : e).join(', ')}]`
        : undefined,
    },
    {
      name: 'Surprise',
      value: t.appraisal ? `salience=${t.appraisal.salience.toFixed(2)}` : 'skip',
      salience: t.appraisal?.salience ?? 0,
      active: t.appraisal !== null,
      detail: t.appraisal?.drives.length
        ? `drives: ${t.appraisal.drives.map((d) => `${d.channel}(${d.magnitude.toFixed(1)})`).join(', ')}`
        : undefined,
    },
    {
      name: 'Modulate',
      value: t.modulatorState
        ? Object.entries(t.modulatorState)
            .filter(([, s]) => s.phasic !== 0)
            .map(([ch, s]) => `${ch}=${s.effective.toFixed(2)}`)
            .join(' ') || 'baseline'
        : 'skip',
      salience: 0.4,
      active: t.modulatorState !== null,
    },
    {
      name: 'Compete',
      value: t.competitionTrace
        ? `${t.competitionTrace.selected.length} winner, ${t.competitionTrace.suppressed.length} suppressed`
        : 'skip',
      salience: t.competitionTrace?.selected[0]?.strength ?? 0,
      active: (t.competitionTrace?.rawBids.length ?? 0) > 0,
      detail: t.competitionTrace?.selected[0]
        ? `winner: ${t.competitionTrace.selected[0].output} (str=${t.competitionTrace.selected[0].strength.toFixed(2)})`
        : undefined,
    },
    {
      name: 'Broadcast',
      value: t.broadcast
        ? `${t.broadcast.content} via ${t.broadcast.source}`
        : 'no ignition',
      salience: t.broadcast?.salience ?? 0,
      active: t.broadcast !== null,
    },
    {
      name: 'Deliberate',
      value: t.counterfactuals.length > 0
        ? `${t.counterfactuals.length} counterfactual(s)`
        : 'skip',
      salience: 0.4,
      active: t.counterfactuals.length > 0,
    },
    {
      name: 'Observe',
      value: t.divergences.length > 0
        ? `${t.divergences.length} divergence(s)`
        : 'no divergences',
      salience: t.divergences.length > 0 ? 0.8 : 0.2,
      active: t.divergences.length > 0,
    },
    {
      name: 'Narrate',
      value: t.narrativeState
        ? `coherence=${t.narrativeState.coherence.toFixed(2)}, episodes=${t.narrativeState.trajectory.length}`
        : 'skip',
      salience: t.narrativeState?.coherence ?? 0,
      active: t.narrativeState !== null && t.narrativeState.trajectory.length > 0,
    },
    {
      name: 'Act',
      value: `${t.action}`,
      salience: 1,
      active: true,
    },
    {
      name: 'Consolidate',
      value: 'cycle',
      salience: 0.3,
      active: true,
    },
  ];
}

export function PipelineFlow({ trace }: PipelineFlowProps) {
  const stages = extractStages(trace);

  return (
    <div className="space-y-1">
      {stages.map((stage, i) => (
        <div key={stage.name}>
          <StageCard
            name={stage.name}
            index={i}
            value={stage.value}
            salience={stage.salience}
            active={stage.active}
            detail={stage.detail}
          />
          {i < stages.length - 1 && (
            <div className="flex justify-center py-0.5">
              <div className={`w-px h-3 ${stage.active ? 'bg-neural-700' : 'bg-border-subtle'}`} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
