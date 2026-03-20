import { useMonitor } from './use-monitor';
import { SignalChart } from './components/signal-chart';
import { CognitiveState } from './components/cognitive-state';
import { NarrativePanel } from './components/narrative-panel';
import { TickInspector } from './components/tick-inspector';

export default function App() {
  const { traces, isRunning, tickCount, toggle } = useMonitor();
  const latestTrace = traces.length > 0 ? traces[traces.length - 1] : null;

  return (
    <div className="h-screen flex flex-col overflow-hidden" style={{ background: 'var(--bg-deep)' }}>
      {/* ─── Status Bar ─── */}
      <header className="flex-none h-10 flex items-center justify-between px-5 border-b relative" style={{ borderColor: 'var(--border-dim)', background: 'var(--bg-surface)' }}>
        {/* Animated border glow */}
        <div className="absolute bottom-0 left-0 right-0 h-px overflow-hidden">
          <div
            className="h-full w-1/3"
            style={{
              background: `linear-gradient(90deg, transparent, var(--phosphor), transparent)`,
              animation: isRunning ? 'scan 3s linear infinite' : 'none',
              opacity: isRunning ? 0.6 : 0,
            }}
          />
        </div>

        <div className="flex items-center gap-3">
          <div className={`led ${isRunning ? 'led-green animate-pulse-glow' : ''}`} style={{ background: isRunning ? undefined : 'var(--text-dim)' }} />
          <h1 className="font-display font-bold text-sm tracking-widest" style={{ color: 'var(--phosphor-dim)' }}>
            VIGIL
          </h1>
          <span className="font-display text-[10px] tracking-wider" style={{ color: 'var(--text-dim)' }}>
            COGNITIVE LOOP SIGNAL MONITOR
          </span>
        </div>

        <div className="flex items-center gap-5">
          {tickCount > 0 && (
            <div className="flex items-center gap-4 font-data text-[11px]" style={{ color: 'var(--text-dim)' }}>
              <span>TICK <span style={{ color: 'var(--phosphor-dim)' }}>{String(tickCount).padStart(4, '0')}</span></span>
              <span>BUF <span style={{ color: 'var(--phosphor-dim)' }}>{traces.length}</span></span>
            </div>
          )}
          <button
            onClick={toggle}
            className="font-display text-[10px] font-semibold tracking-widest px-4 py-1 transition-all duration-200"
            style={{
              color: isRunning ? 'var(--danger)' : 'var(--phosphor)',
              border: `1px solid ${isRunning ? 'rgba(255,71,87,0.3)' : 'rgba(0,255,136,0.2)'}`,
              borderRadius: 'var(--radius)',
              background: isRunning ? 'rgba(255,71,87,0.08)' : 'rgba(0,255,136,0.06)',
            }}
          >
            {isRunning ? 'HALT' : 'ENGAGE'}
          </button>
        </div>
      </header>

      {/* ─── Main Grid ─── */}
      <div className="flex-1 grid grid-cols-[240px_1fr_260px] gap-px overflow-hidden" style={{ background: 'var(--border-dim)' }}>
        {/* Left column — Cognitive State */}
        <div className="overflow-y-auto custom-scroll" style={{ background: 'var(--bg-deep)' }}>
          <CognitiveState trace={latestTrace} />
        </div>

        {/* Center column — Chart + Narrative */}
        <div className="flex flex-col overflow-hidden" style={{ background: 'var(--bg-deep)' }}>
          <div className="flex-none">
            <SignalChart traces={traces} />
          </div>
          <div className="flex-1 overflow-hidden">
            <NarrativePanel traces={traces} />
          </div>
        </div>

        {/* Right column — Tick Inspector */}
        <div className="overflow-hidden" style={{ background: 'var(--bg-deep)' }}>
          <TickInspector traces={traces} />
        </div>
      </div>
    </div>
  );
}
