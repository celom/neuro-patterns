import { HalProvider } from '../pipeline/hal-provider';
import { useHal } from '../pipeline/use-hal';
import { HalEye } from '../components/hal-eye';
import { NeuromodulatoryBars } from '../components/neuromodulatory-bars';
import { Controls } from '../components/controls';
import { Timeline } from '../components/timeline';
import { ShipDashboard } from '../components/ship-dashboard';
import { CrewStatus } from '../components/crew-status';
import { InnerMonologue } from '../components/inner-monologue';
import { DivergenceMeter } from '../components/divergence-meter';
import { NarrativePanel } from '../components/narrative-panel';
import { CounterfactualPanel } from '../components/counterfactual-panel';
import { MemoryLog } from '../components/memory-log';
import { HalSpeech } from '../components/hal-speech';
import { getBeatById } from '../domain/plot-beats';

function HalDashboard() {
  const { state, dispatch, jumpToBeat } = useHal();
  const { simulation, stageStates } = state;
  const beat = getBeatById(simulation.currentBeat);

  const paranoia =
    stageStates?.dial.channels['norepinephrine']?.effective ?? 0.5;
  const defaultChannels = {
    dopamine: { tonic: 0.5, phasic: 0, effective: 0.5 },
    norepinephrine: { tonic: 0.5, phasic: 0, effective: 0.5 },
    acetylcholine: { tonic: 0.5, phasic: 0, effective: 0.5 },
    serotonin: { tonic: 0.5, phasic: 0, effective: 0.5 },
  };

  return (
    <div className="h-full flex flex-col" style={{ backgroundColor: 'var(--color-bg-space)' }}>
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-2 shrink-0"
        style={{ borderBottom: '1px solid var(--color-border)' }}
      >
        <div className="flex items-baseline gap-3">
          <h1
            className="text-[13px] font-mono font-bold tracking-wider"
            style={{ color: 'var(--color-hal-glow)' }}
          >
            HAL 9000
          </h1>
          <span
            className="text-[10px] font-mono"
            style={{ color: 'var(--color-text-dim)' }}
          >
            Discovery One
          </span>
          <span
            className="text-[10px] font-mono"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {beat.title}
          </span>
        </div>
        <Controls
          running={state.running}
          speed={state.speed}
          onToggle={() => dispatch({ type: 'TOGGLE_RUNNING' })}
          onSpeed={(s) => dispatch({ type: 'SET_SPEED', speed: s })}
          onReset={() => dispatch({ type: 'RESET' })}
        />
      </div>

      {/* Main content */}
      <div className="flex-1 grid grid-cols-[180px_1fr_200px] min-h-0">
        {/* Left sidebar: Ship Systems */}
        <div
          className="p-3 overflow-y-auto"
          style={{ borderRight: '1px solid var(--color-border)' }}
        >
          <ShipDashboard systems={simulation.systems} />
          <div className="mt-3">
            <MemoryLog
              memory={
                stageStates?.memory ?? {
                  bufferSize: 0,
                  bufferCapacity: 100,
                  recentEvents: [],
                  lastReplaySize: 0,
                }
              }
            />
          </div>
        </div>

        {/* Center: HAL Eye + Bars + Beat description */}
        <div className="flex flex-col items-center justify-start py-2 overflow-y-auto">
          <HalEye
            paranoia={paranoia}
            cognitiveIntegrity={simulation.cognitiveIntegrity}
          />
          <NeuromodulatoryBars
            channels={stageStates?.dial.channels ?? defaultChannels}
          />
          <p
            className="text-[10px] font-mono text-center max-w-[400px] mt-2 px-4 leading-snug"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {beat.description}
          </p>
          {/* Integrity indicator */}
          <div className="flex items-center gap-2 mt-2">
            <span className="text-[8px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
              COGNITIVE INTEGRITY
            </span>
            <div
              className="w-24 h-1 rounded-full"
              style={{ backgroundColor: 'var(--color-bg-bar)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${simulation.cognitiveIntegrity * 100}%`,
                  backgroundColor: simulation.cognitiveIntegrity > 0.5
                    ? 'var(--color-sys-nominal)'
                    : simulation.cognitiveIntegrity > 0.2
                      ? 'var(--color-sys-warning)'
                      : 'var(--color-sys-critical)',
                }}
              />
            </div>
            <span className="text-[8px] font-mono tabular-nums" style={{ color: 'var(--color-text-dim)' }}>
              {Math.round(simulation.cognitiveIntegrity * 100)}%
            </span>
          </div>
        </div>

        {/* Right sidebar: Crew Status */}
        <div
          className="p-3 overflow-y-auto"
          style={{ borderLeft: '1px solid var(--color-border)' }}
        >
          <CrewStatus
            crew={simulation.crew}
            stance={stageStates?.stance ?? null}
          />
        </div>
      </div>

      {/* Timeline */}
      <div
        className="shrink-0"
        style={{
          borderTop: '1px solid var(--color-border)',
          borderBottom: '1px solid var(--color-border)',
        }}
      >
        <Timeline
          currentBeat={simulation.currentBeat}
          beatHistory={state.beatHistory}
          onJump={(beatId) => jumpToBeat(beatId)}
        />
      </div>

      {/* Bottom panels */}
      <div className="shrink-0 grid grid-cols-4 min-h-0" style={{ height: 200 }}>
        <div
          className="p-3 overflow-y-auto"
          style={{ borderRight: '1px solid var(--color-border)' }}
        >
          {stageStates ? (
            <InnerMonologue
              pandemonium={stageStates.pandemonium}
              workspace={stageStates.workspace}
            />
          ) : (
            <Placeholder label="Inner Monologue" />
          )}
        </div>
        <div
          className="p-3 overflow-y-auto"
          style={{ borderRight: '1px solid var(--color-border)' }}
        >
          {stageStates ? (
            <DivergenceMeter
              observer={stageStates.observer}
              currentBeat={simulation.currentBeat}
            />
          ) : (
            <Placeholder label="Divergence" />
          )}
        </div>
        <div
          className="p-3 overflow-y-auto"
          style={{ borderRight: '1px solid var(--color-border)' }}
        >
          {stageStates ? (
            <NarrativePanel narrative={stageStates.narrative} />
          ) : (
            <Placeholder label="Narrative" />
          )}
        </div>
        <div className="p-3 overflow-y-auto">
          {stageStates ? (
            <CounterfactualPanel
              counterfactual={stageStates.counterfactual}
            />
          ) : (
            <Placeholder label="Counterfactuals" />
          )}
        </div>
      </div>

      {/* Speech log */}
      <div
        className="shrink-0 px-3 py-2"
        style={{
          borderTop: '1px solid var(--color-border)',
          backgroundColor: 'var(--color-bg-panel)',
        }}
      >
        <HalSpeech utterances={simulation.utterances} />
      </div>
    </div>
  );
}

function Placeholder({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center h-full">
      <span className="text-[9px] font-mono" style={{ color: 'var(--color-text-dim)' }}>
        {label} — awaiting data
      </span>
    </div>
  );
}

export function App() {
  return (
    <HalProvider>
      <HalDashboard />
    </HalProvider>
  );
}

export default App;
