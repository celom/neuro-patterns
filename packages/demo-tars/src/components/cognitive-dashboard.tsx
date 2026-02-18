import { useTars } from '../pipeline/use-tars';
import { InnerVoiceStage } from './stages/inner-voice-stage';
import { RepertoireStage } from './stages/repertoire-stage';
import { PandemoniumStage } from './stages/pandemonium-stage';
import { PredictionStage } from './stages/prediction-stage';
import { WorkspaceStage } from './stages/workspace-stage';
import { ObserverStage } from './stages/observer-stage';
import { MemoryStage } from './stages/memory-stage';
import { NarrativeStage } from './stages/narrative-stage';
import { CounterfactualStage } from './stages/counterfactual-stage';
import { StanceStage } from './stages/stance-stage';
import { DialStage } from './stages/dial-stage';

export function CognitiveDashboard() {
  const { state } = useTars();
  const s = state.stageStates;

  if (!s) {
    return (
      <div
        style={{
          width: 280,
          flexShrink: 0,
          borderLeft: '1px solid var(--color-border)',
          background: 'var(--color-bg-panel)',
          padding: '12px 8px',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            fontSize: 10,
            color: 'var(--color-text-dim)',
            textTransform: 'uppercase',
            letterSpacing: '0.1em',
            marginBottom: 12,
          }}
        >
          Cognitive Pipeline
        </div>
        <div style={{ fontSize: 10, color: 'var(--color-text-dim)', textAlign: 'center', paddingTop: 40 }}>
          Awaiting input...
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        width: 280,
        flexShrink: 0,
        borderLeft: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        padding: '12px 8px',
        overflowY: 'auto',
      }}
    >
      <div
        style={{
          fontSize: 10,
          color: 'var(--color-text-dim)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom: 8,
        }}
      >
        Cognitive Pipeline
      </div>

      <InnerVoiceStage />
      <RepertoireStage data={s.repertoire} />
      <PandemoniumStage data={s.pandemonium} />
      <WorkspaceStage data={s.workspace} />
      <PredictionStage data={s.predictor} />
      <ObserverStage data={s.observer} />
      <DialStage data={s.dial} />
      <MemoryStage data={s.memory} />
      <NarrativeStage data={s.narrative} />
      <CounterfactualStage data={s.counterfactual} />
      <StanceStage data={s.stance} />
    </div>
  );
}
