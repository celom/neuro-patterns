import { usePipeline } from '../pipeline/use-pipeline';
import { EventStream } from './event-stream';
import { StageCard } from './stage-card';
import { RepertoireStage } from './stages/repertoire-stage';
import { PandemoniumStage } from './stages/pandemonium-stage';
import { WorkspaceStage } from './stages/workspace-stage';
import { MemoryStage } from './stages/memory-stage';
import { PredictorStage } from './stages/predictor-stage';
import { ObserverStage } from './stages/observer-stage';
import { InboxPanel } from './inbox-panel';

export function PipelineView() {
  const { state } = usePipeline();
  const stages = state.stageStates;

  return (
    <div className="flex gap-3 p-4 overflow-x-auto flex-1 min-h-0">
      <EventStream />

      <div className="flex gap-3 items-start">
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

      <InboxPanel />
    </div>
  );
}
