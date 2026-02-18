import { useState } from 'react';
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
import { RawPromptPanel } from './raw-prompt-panel';

type Tab = 'pipeline' | 'prompt';

const tabStyle = (active: boolean): React.CSSProperties => ({
  flex: 1,
  padding: '4px 0',
  background: 'none',
  border: 'none',
  borderBottom: active ? '1px solid var(--color-tars-accent)' : '1px solid transparent',
  color: active ? 'var(--color-tars-accent)' : 'var(--color-text-dim)',
  fontSize: 9,
  textTransform: 'uppercase',
  letterSpacing: '0.1em',
  cursor: 'pointer',
  fontFamily: 'inherit',
});

export function CognitiveDashboard() {
  const { state } = useTars();
  const s = state.stageStates;
  const [tab, setTab] = useState<Tab>('pipeline');

  return (
    <div
      style={{
        width: 280,
        flexShrink: 0,
        borderLeft: '1px solid var(--color-border)',
        background: 'var(--color-bg-panel)',
        padding: '12px 8px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Tab bar */}
      <div style={{ display: 'flex', marginBottom: 8, flexShrink: 0 }}>
        <button style={tabStyle(tab === 'pipeline')} onClick={() => setTab('pipeline')}>
          Pipeline
        </button>
        <button style={tabStyle(tab === 'prompt')} onClick={() => setTab('prompt')}>
          Ongoing Prompt
        </button>
      </div>

      {/* Tab content */}
      {tab === 'prompt' ? (
        <RawPromptPanel />
      ) : !s ? (
        <div style={{ fontSize: 10, color: 'var(--color-text-dim)', textAlign: 'center', paddingTop: 40 }}>
          Awaiting input...
        </div>
      ) : (
        <div style={{ flex: 1, overflowY: 'auto' }}>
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
      )}
    </div>
  );
}
