import { useCallback, useState } from 'react';
import type { PatternSlot } from '@celom/cognitive-loop';
import type { SimulationControls, SimulationState } from '../hooks/useSimulation';

interface AblationBarProps {
  state: SimulationState;
  controls: SimulationControls;
}

const PATTERN_TOGGLES = [
  { key: 'transducer', label: 'Transducer', short: 'TRN' },
  { key: 'prediction', label: 'Prediction', short: 'PRD' },
  { key: 'competition', label: 'Competition', short: 'CMP' },
  { key: 'workspace', label: 'Workspace', short: 'WKS' },
  { key: 'dial', label: 'Dial', short: 'DIA' },
  { key: 'observer', label: 'Observer', short: 'OBS' },
  { key: 'narrative', label: 'Narrative', short: 'NAR' },
  { key: 'consolidation', label: 'Consolidation', short: 'CON' },
  { key: 'counterfactuals', label: 'Counterfactuals', short: 'CTF' },
  { key: 'intentionalStance', label: 'Intent. Stance', short: 'INT' },
  { key: 'repertoire', label: 'Repertoire', short: 'REP' },
] as const;

function Toggle({
  label,
  short,
  enabled,
  onToggle,
}: {
  label: string;
  short: string;
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className="group flex flex-col items-center gap-1"
      title={label}
    >
      <div
        className="relative flex h-5 w-9 items-center rounded-full transition-all duration-300"
        style={{
          background: enabled
            ? 'rgba(0, 240, 255, 0.15)'
            : 'rgba(15, 23, 42, 0.8)',
          border: `1px solid ${enabled ? 'rgba(0, 240, 255, 0.3)' : 'rgba(51, 65, 85, 0.5)'}`,
          boxShadow: enabled ? '0 0 8px rgba(0, 240, 255, 0.1)' : 'none',
        }}
      >
        <div
          className="absolute h-3.5 w-3.5 rounded-full transition-all duration-300"
          style={{
            left: enabled ? '17px' : '2px',
            background: enabled ? '#00f0ff' : '#334155',
            boxShadow: enabled ? '0 0 4px rgba(0, 240, 255, 0.5)' : 'none',
          }}
        />
      </div>
      <span
        className="text-[8px] tracking-wider transition-colors duration-300"
        style={{
          color: enabled ? '#00f0ff' : '#334155',
          fontFamily: "'DM Mono', monospace",
        }}
      >
        {short}
      </span>
    </button>
  );
}

export function AblationBar({ state, controls }: AblationBarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [enabledPatterns, setEnabledPatterns] = useState<Record<string, boolean>>(
    Object.fromEntries(PATTERN_TOGGLES.map((p) => [p.key, true])),
  );

  const togglePattern = useCallback((key: string) => {
    setEnabledPatterns((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      // Propagate to simulation (Fix #3)
      const disabled = new Set<PatternSlot>();
      for (const [k, enabled] of Object.entries(next)) {
        if (!enabled) disabled.add(k as PatternSlot);
      }
      controls.setDisabledSlots(disabled);
      return next;
    });
  }, [controls]);

  // Compute metrics
  const survivalTime = state.tickCount;
  const efficiency = state.traceHistory.length > 0
    ? state.traceHistory.filter((t) => {
        const action = (t.action as { lastAction?: string })?.lastAction;
        return action === 'eat';
      }).length / Math.max(1, state.traceHistory.length)
    : 0;

  return (
    <div
      className="shrink-0 transition-all duration-300"
      style={{
        borderTop: '1px solid rgba(100, 200, 255, 0.06)',
        background: 'rgba(5, 8, 16, 0.95)',
      }}
    >
      {/* Collapse toggle */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-center py-1 transition-colors hover:bg-white/[0.02]"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          className="transition-transform duration-300"
          style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
        >
          <path
            d="M4 10L8 6L12 10"
            stroke="#334155"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {!collapsed && (
        <div className="px-4 pb-3">
          {/* Top row: Transport controls + Speed + Regime + Metrics */}
          <div className="mb-3 flex items-center gap-4">
            {/* Transport controls */}
            <div className="flex items-center gap-1">
              {/* Play/Pause */}
              <button
                onClick={state.running ? controls.pause : controls.start}
                className="flex h-7 w-7 items-center justify-center rounded transition-all"
                style={{
                  background: state.running
                    ? 'rgba(0, 240, 255, 0.1)'
                    : 'rgba(15, 23, 42, 0.8)',
                  border: `1px solid ${state.running ? 'rgba(0, 240, 255, 0.3)' : 'rgba(51, 65, 85, 0.4)'}`,
                }}
                title={state.running ? 'Pause' : 'Play'}
              >
                {state.running ? (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="#00f0ff">
                    <rect x="2" y="1" width="3" height="10" rx="0.5" />
                    <rect x="7" y="1" width="3" height="10" rx="0.5" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="#64748b">
                    <polygon points="2,1 11,6 2,11" />
                  </svg>
                )}
              </button>

              {/* Step */}
              <button
                onClick={controls.step}
                className="flex h-7 w-7 items-center justify-center rounded transition-all"
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(51, 65, 85, 0.4)',
                }}
                title="Step one tick"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="#64748b"
                >
                  <polygon points="1,1 7,6 1,11" />
                  <rect x="8" y="1" width="2.5" height="10" rx="0.5" />
                </svg>
              </button>

              {/* Reset */}
              <button
                onClick={controls.reset}
                className="flex h-7 w-7 items-center justify-center rounded transition-all"
                style={{
                  background: 'rgba(15, 23, 42, 0.8)',
                  border: '1px solid rgba(51, 65, 85, 0.4)',
                }}
                title="Reset"
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="#64748b"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                >
                  <path d="M1 3.5A5 5 0 0 1 9.5 2M11 8.5A5 5 0 0 1 2.5 10" />
                  <polyline points="1,1 1,4 4,4" />
                  <polyline points="11,11 11,8 8,8" />
                </svg>
              </button>
            </div>

            {/* Speed slider */}
            <div className="flex items-center gap-2">
              <span
                className="text-[9px] uppercase tracking-wider"
                style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
              >
                Speed
              </span>
              <input
                type="range"
                min={1}
                max={60}
                value={state.tickRate}
                onChange={(e) => controls.setTickRate(Number(e.target.value))}
                className="h-1 w-24 appearance-none rounded-full"
                style={{
                  background: `linear-gradient(90deg, #00f0ff ${((state.tickRate - 1) / 59) * 100}%, #1e293b ${((state.tickRate - 1) / 59) * 100}%)`,
                }}
              />
              <span
                className="w-10 text-[9px] tabular-nums"
                style={{ color: '#64748b', fontFamily: "'DM Mono', monospace" }}
              >
                {state.tickRate} t/s
              </span>
            </div>

            {/* Regime change */}
            <button
              onClick={controls.triggerRegimeChange}
              className="rounded px-2.5 py-1 text-[9px] uppercase tracking-wider transition-all"
              style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.2)',
                color: '#f59e0b',
                fontFamily: "'DM Mono', monospace",
              }}
            >
              Regime Shift
            </button>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Live metrics */}
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[8px] uppercase tracking-wider"
                  style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
                >
                  Tick
                </span>
                <span
                  className="text-[10px] tabular-nums"
                  style={{ color: '#00f0ff', fontFamily: "'DM Mono', monospace" }}
                >
                  {state.tickCount}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[8px] uppercase tracking-wider"
                  style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
                >
                  Eff.
                </span>
                <span
                  className="text-[10px] tabular-nums"
                  style={{ color: '#22c55e', fontFamily: "'DM Mono', monospace" }}
                >
                  {(efficiency * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[8px] uppercase tracking-wider"
                  style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
                >
                  Alive
                </span>
                <span
                  className="text-[10px] tabular-nums"
                  style={{
                    color: state.creatureAlive ? '#22c55e' : '#ef4444',
                    fontFamily: "'DM Mono', monospace",
                  }}
                >
                  {state.creatureAlive ? `${survivalTime}t` : 'DEAD'}
                </span>
              </div>
            </div>
          </div>

          {/* Bottom row: Ablation toggles */}
          <div className="flex items-start justify-between gap-1">
            <span
              className="mt-1 shrink-0 text-[9px] uppercase tracking-wider"
              style={{ color: '#334155', fontFamily: "'DM Mono', monospace" }}
            >
              Ablate
            </span>
            <div className="flex flex-wrap justify-center gap-3">
              {PATTERN_TOGGLES.map((p) => (
                <Toggle
                  key={p.key}
                  label={p.label}
                  short={p.short}
                  enabled={enabledPatterns[p.key]}
                  onToggle={() => togglePattern(p.key)}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
