import { useSimulation } from '../hooks/useSimulation';
import { WorldPanel } from './WorldPanel';
import { CognitiveRing } from './CognitiveRing';
import { BodyPanel } from './BodyPanel';
import { NarrativePanel } from './NarrativePanel';
import { AblationBar } from './AblationBar';

function PanelFrame({
  children,
  position,
}: {
  children: React.ReactNode;
  position: 'tl' | 'tr' | 'bl' | 'br';
}) {
  const borderRadius =
    position === 'tl'
      ? '8px 0 0 0'
      : position === 'tr'
        ? '0 8px 0 0'
        : position === 'bl'
          ? '0 0 0 8px'
          : '0 0 8px 0';

  return (
    <div
      className="relative overflow-hidden"
      style={{
        borderRadius,
        background: 'rgba(8, 12, 24, 0.85)',
        border: '1px solid rgba(100, 200, 255, 0.06)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {/* Corner accents */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          borderRadius,
          background:
            'linear-gradient(135deg, rgba(0, 240, 255, 0.02) 0%, transparent 40%)',
        }}
      />
      {children}
    </div>
  );
}

export function Dashboard() {
  const [state, controls] = useSimulation();

  return (
    <div
      className="flex h-screen w-screen flex-col overflow-hidden"
      style={{
        background: '#0a0f1a',
        fontFamily: "'DM Mono', 'JetBrains Mono', monospace",
      }}
    >
      {/* Header bar */}
      <div
        className="flex shrink-0 items-center justify-between px-4 py-2"
        style={{
          borderBottom: '1px solid rgba(100, 200, 255, 0.04)',
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="h-2 w-2 rounded-full"
            style={{
              background: state.running ? '#00f0ff' : '#334155',
              boxShadow: state.running
                ? '0 0 8px rgba(0, 240, 255, 0.4)'
                : 'none',
              transition: 'all 0.3s ease',
            }}
          />
          <span
            className="text-xs uppercase tracking-[0.3em]"
            style={{ color: '#4a6670' }}
          >
            Adaptive Forager
          </span>
          <span
            className="text-[10px] tracking-wider"
            style={{ color: '#1e293b' }}
          >
            /
          </span>
          <span
            className="text-[10px] tracking-wider"
            style={{ color: '#334155' }}
          >
            cognitive-loop observatory
          </span>
        </div>

        <div className="flex items-center gap-4">
          <span
            className="text-[9px] tabular-nums tracking-wider"
            style={{ color: '#334155' }}
          >
            {state.creatureAlive ? 'ACTIVE' : 'TERMINATED'}
          </span>
        </div>
      </div>

      {/* Main 2x2 grid */}
      <div
        className="grid flex-1 gap-px p-2"
        style={{
          gridTemplateColumns: '1fr 1fr',
          gridTemplateRows: '1fr 1fr',
          minHeight: 0,
        }}
      >
        <PanelFrame position="tl">
          <WorldPanel world={state.world} trace={state.trace} />
        </PanelFrame>

        <PanelFrame position="tr">
          <CognitiveRing
            trace={state.trace}
            tickCount={state.tickCount}
          />
        </PanelFrame>

        <PanelFrame position="bl">
          <BodyPanel
            trace={state.trace}
            traceHistory={state.traceHistory}
          />
        </PanelFrame>

        <PanelFrame position="br">
          <NarrativePanel
            trace={state.trace}
            traceHistory={state.traceHistory}
          />
        </PanelFrame>
      </div>

      {/* Ablation control bar */}
      <AblationBar state={state} controls={controls} />
    </div>
  );
}
