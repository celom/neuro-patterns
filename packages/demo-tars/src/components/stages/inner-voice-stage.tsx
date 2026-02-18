import { useTars } from '../../pipeline/use-tars';
import { StageCard, StageRow } from './stage-card';

export function InnerVoiceStage() {
  const { state } = useTars();

  const isActive = state.phase === 'inner-voice-pre' || state.phase === 'inner-voice-post';

  return (
    <StageCard label="Inner Voice" active={isActive}>
      <StageRow
        label="pre"
        value={state.innerVoicePreLatencyMs ? `${state.innerVoicePreLatencyMs}ms` : '--'}
      />
      <StageRow
        label="post"
        value={state.innerVoicePostLatencyMs ? `${state.innerVoicePostLatencyMs}ms` : '--'}
      />
      {state.innerVoicePreReasoning && (
        <div style={{ fontSize: 9, color: 'var(--color-text-dim)', marginTop: 4, lineHeight: 1.4 }}>
          <span style={{ color: 'var(--color-tars-active)' }}>PRE: </span>
          {state.innerVoicePreReasoning}
        </div>
      )}
      {state.innerVoicePostReasoning && (
        <div style={{ fontSize: 9, color: 'var(--color-text-dim)', marginTop: 2, lineHeight: 1.4 }}>
          <span style={{ color: 'var(--color-tars-accent)' }}>POST: </span>
          {state.innerVoicePostReasoning}
        </div>
      )}
    </StageCard>
  );
}
