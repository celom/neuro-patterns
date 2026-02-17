import { usePipeline } from '../pipeline/use-pipeline';
import { EventStream } from './event-stream';
import { StageCard } from './stage-card';
import { RepertoireStage } from './stages/repertoire-stage';
import { PandemoniumStage } from './stages/pandemonium-stage';
import { WorkspaceStage } from './stages/workspace-stage';
import { MemoryStage } from './stages/memory-stage';
import { PredictorStage } from './stages/predictor-stage';
import { ObserverStage } from './stages/observer-stage';
import { DialStage } from './stages/dial-stage';
import { NarrativeStage } from './stages/narrative-stage';
import { CounterfactualStage } from './stages/counterfactual-stage';
import { StanceStage } from './stages/stance-stage';
import { InboxPanel } from './inbox-panel';
import { LearningPanel } from './learning-panel';

export function SystemMonitoring() {
  const { state } = usePipeline();
  const stages = state.stageStates;

  return (
    <section className="flex flex-col gap-3 px-4 pt-4">
      <div className="flex items-center gap-2 px-1">
        <div className="h-px flex-1 bg-border-default" />
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary whitespace-nowrap">
          Core Pipeline
        </h2>
        <div className="h-px flex-1 bg-border-default" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        <StageCard stage="repertoire" active={state.running}>
          <RepertoireStage data={stages?.repertoire ?? null} />
        </StageCard>

        <StageCard stage="pandemonium" active={state.running}>
          <PandemoniumStage data={stages?.pandemonium ?? null} />
        </StageCard>

        <StageCard stage="workspace" active={state.running}>
          <WorkspaceStage data={stages?.workspace ?? null} />
        </StageCard>

        <StageCard stage="memory" active={state.running}>
          <MemoryStage data={stages?.memory ?? null} />
        </StageCard>

        <StageCard stage="predictor" active={state.running}>
          <PredictorStage data={stages?.predictor ?? null} />
        </StageCard>

        <StageCard stage="observer" active={state.running}>
          <ObserverStage data={stages?.observer ?? null} />
        </StageCard>
      </div>

      <div className="flex items-center gap-2 px-1">
        <div className="h-px flex-1 bg-border-default" />
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary whitespace-nowrap">
          Enhancement Layers
        </h2>
        <div className="h-px flex-1 bg-border-default" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <StageCard stage="dial" active={state.running}>
          <DialStage data={stages?.dial ?? null} />
        </StageCard>

        <StageCard stage="narrative" active={state.running}>
          <NarrativeStage data={stages?.narrative ?? null} />
        </StageCard>

        <StageCard stage="counterfactual" active={state.running}>
          <CounterfactualStage data={stages?.counterfactual ?? null} />
        </StageCard>

        <StageCard stage="stance" active={state.running}>
          <StanceStage data={stages?.stance ?? null} />
        </StageCard>
      </div>
    </section>
  );
}

export function PipelineView() {
  return (
    <div className="flex-1 min-h-0 overflow-auto px-4 pb-4 pt-3">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_2fr_280px] gap-3 h-full">
        <EventStream />
        <InboxPanel />
        <LearningPanel />
      </div>
    </div>
  );
}
