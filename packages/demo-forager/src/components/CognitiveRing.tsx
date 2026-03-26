import { useMemo } from 'react';
import type { TickTrace } from '@celom/cognitive-loop';
import type { ForagerState } from '../simulation/types';
import type { CycleStage } from '@celom/cognitive-loop';

interface CognitiveRingProps {
  trace: TickTrace<ForagerState> | null;
  tickCount: number;
}

const STAGES: CycleStage[] = [
  'perceive',
  'predict',
  'surprise',
  'modulate',
  'compete',
  'broadcast',
  'deliberate',
  'observe',
  'narrate',
  'act',
  'consolidate',
];

const STAGE_COLORS: Record<CycleStage, string> = {
  perceive: '#00f0ff',
  predict: '#6366f1',
  surprise: '#f59e0b',
  modulate: '#ec4899',
  compete: '#f97316',
  broadcast: '#fbbf24',
  deliberate: '#8b5cf6',
  observe: '#14b8a6',
  narrate: '#a78bfa',
  act: '#00f0ff',
  consolidate: '#10b981',
};

const DEMON_NAMES = [
  'forage-known',
  'explore',
  'flee',
  'rest',
  'eat',
  'test-theory',
];

const DEMON_COLORS = [
  '#22c55e',
  '#6366f1',
  '#ef4444',
  '#64748b',
  '#f59e0b',
  '#8b5cf6',
];

export function CognitiveRing({ trace, tickCount }: CognitiveRingProps) {
  // Determine which stage is active based on signals in the trace
  const activeStage = useMemo<CycleStage | null>(() => {
    if (!trace?.signals || trace.signals.length === 0) return null;
    const lastSignal = trace.signals[trace.signals.length - 1];
    return lastSignal?.stage ?? null;
  }, [trace]);

  // Extract demon bids from competition trace
  const demonBids = useMemo(() => {
    if (!trace?.competitionTrace) {
      return DEMON_NAMES.map((name) => ({ name, strength: 0, isWinner: false }));
    }
    const raw = trace.competitionTrace.rawBids;
    const selectedSet = new Set(
      trace.competitionTrace.selected.map((b) => b.output),
    );

    return DEMON_NAMES.map((name, i) => ({
      name,
      strength: raw[i]?.strength ?? 0,
      isWinner: raw[i] ? selectedSet.has(raw[i].output) : false,
    }));
  }, [trace]);

  const maxStrength = Math.max(0.01, ...demonBids.map((d) => d.strength));

  // Ring geometry
  const cx = 140;
  const cy = 140;
  const radius = 110;

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden">
      <div className="absolute top-3 left-3 z-10">
        <span
          className="text-[10px] uppercase tracking-[0.2em] font-medium"
          style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
        >
          Cognitive Ring
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center pt-4">
        <div className="relative" style={{ width: 280, height: 280 }}>
          <svg
            viewBox="0 0 280 280"
            className="absolute inset-0"
            style={{ filter: 'drop-shadow(0 0 2px rgba(0,240,255,0.15))' }}
          >
            {/* Outer ring track */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="rgba(100, 200, 255, 0.06)"
              strokeWidth="1"
            />

            {/* Connection arcs between stages */}
            {STAGES.map((stage, i) => {
              const angle = (i / STAGES.length) * Math.PI * 2 - Math.PI / 2;
              const nextAngle =
                ((i + 1) / STAGES.length) * Math.PI * 2 - Math.PI / 2;
              const x1 = cx + Math.cos(angle) * radius;
              const y1 = cy + Math.sin(angle) * radius;
              const x2 = cx + Math.cos(nextAngle) * radius;
              const y2 = cy + Math.sin(nextAngle) * radius;

              const isActive = activeStage === stage;
              const signalOnArc = trace?.signals?.some(
                (s) => s.stage === stage,
              );

              return (
                <line
                  key={`arc-${stage}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={
                    isActive
                      ? STAGE_COLORS[stage]
                      : signalOnArc
                        ? 'rgba(100, 200, 255, 0.15)'
                        : 'rgba(100, 200, 255, 0.04)'
                  }
                  strokeWidth={isActive ? 2 : signalOnArc ? 1.5 : 0.5}
                  style={{
                    transition: 'all 0.3s ease',
                    filter: isActive
                      ? `drop-shadow(0 0 4px ${STAGE_COLORS[stage]})`
                      : 'none',
                  }}
                />
              );
            })}

            {/* Stage nodes */}
            {STAGES.map((stage, i) => {
              const angle = (i / STAGES.length) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(angle) * radius;
              const y = cy + Math.sin(angle) * radius;
              const isActive = activeStage === stage;
              const hasSignal = trace?.signals?.some(
                (s) => s.stage === stage,
              );

              return (
                <g key={stage}>
                  {/* Glow ring for active */}
                  {isActive && (
                    <circle
                      cx={x}
                      cy={y}
                      r={12}
                      fill="none"
                      stroke={STAGE_COLORS[stage]}
                      strokeWidth="1"
                      opacity={0.4}
                      style={{
                        filter: `drop-shadow(0 0 6px ${STAGE_COLORS[stage]})`,
                      }}
                    >
                      <animate
                        attributeName="r"
                        values="12;16;12"
                        dur="1.5s"
                        repeatCount="indefinite"
                      />
                      <animate
                        attributeName="opacity"
                        values="0.4;0.1;0.4"
                        dur="1.5s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  )}

                  {/* Node dot */}
                  <circle
                    cx={x}
                    cy={y}
                    r={isActive ? 6 : hasSignal ? 4.5 : 3}
                    fill={
                      isActive
                        ? STAGE_COLORS[stage]
                        : hasSignal
                          ? STAGE_COLORS[stage] + '88'
                          : '#1e293b'
                    }
                    stroke={
                      isActive
                        ? STAGE_COLORS[stage]
                        : hasSignal
                          ? STAGE_COLORS[stage] + '44'
                          : '#334155'
                    }
                    strokeWidth={1}
                    style={{
                      transition: 'all 0.3s ease',
                      filter: isActive
                        ? `drop-shadow(0 0 6px ${STAGE_COLORS[stage]})`
                        : 'none',
                    }}
                  />

                  {/* Label */}
                  <text
                    x={x + Math.cos(angle) * 20}
                    y={y + Math.sin(angle) * 20}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isActive ? STAGE_COLORS[stage] : '#4a5568'}
                    fontSize="7"
                    fontFamily="'DM Mono', monospace"
                    style={{ transition: 'fill 0.3s ease' }}
                  >
                    {stage.slice(0, 4).toUpperCase()}
                  </text>
                </g>
              );
            })}

            {/* Broadcast ignition pulse */}
            {trace?.broadcast && (
              <circle
                cx={cx}
                cy={cy}
                r={20}
                fill="none"
                stroke="#fbbf24"
                strokeWidth="1.5"
                opacity="0.6"
              >
                <animate
                  attributeName="r"
                  values="20;90;110"
                  dur="0.8s"
                  repeatCount="1"
                  fill="freeze"
                />
                <animate
                  attributeName="opacity"
                  values="0.6;0.2;0"
                  dur="0.8s"
                  repeatCount="1"
                  fill="freeze"
                />
              </circle>
            )}
          </svg>

          {/* Center — tick counter + generation */}
          <div
            className="absolute flex flex-col items-center justify-center"
            style={{
              top: cy - 20,
              left: cx - 30,
              width: 60,
              height: 40,
            }}
          >
            <span
              className="text-[10px] uppercase tracking-wider"
              style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
            >
              Tick
            </span>
            <span
              className="text-base font-light tabular-nums"
              style={{ color: '#00f0ff', fontFamily: "'DM Mono', monospace" }}
            >
              {tickCount}
            </span>
          </div>
        </div>
      </div>

      {/* Pandemonium bars */}
      <div className="shrink-0 px-4 pb-3">
        <div className="mb-1.5">
          <span
            className="text-[9px] uppercase tracking-[0.15em]"
            style={{ color: '#4a6670', fontFamily: "'DM Mono', monospace" }}
          >
            Pandemonium
          </span>
        </div>
        <div className="space-y-1">
          {demonBids.map((demon, i) => (
            <div key={demon.name} className="flex items-center gap-2">
              <span
                className="w-16 truncate text-right text-[9px]"
                style={{
                  color: demon.isWinner ? DEMON_COLORS[i] : '#4a5568',
                  fontFamily: "'DM Mono', monospace",
                  transition: 'color 0.3s ease',
                }}
              >
                {demon.name}
              </span>
              <div
                className="relative h-2.5 flex-1 overflow-hidden rounded-sm"
                style={{ background: 'rgba(15, 23, 42, 0.6)' }}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-sm"
                  style={{
                    width: `${(demon.strength / maxStrength) * 100}%`,
                    background: demon.isWinner
                      ? DEMON_COLORS[i]
                      : DEMON_COLORS[i] + '44',
                    opacity: demon.isWinner ? 1 : 0.5,
                    transition: 'width 0.3s ease, opacity 0.3s ease',
                    boxShadow: demon.isWinner
                      ? `0 0 8px ${DEMON_COLORS[i]}66`
                      : 'none',
                  }}
                />
              </div>
              <span
                className="w-7 text-right text-[9px] tabular-nums"
                style={{
                  color: demon.isWinner ? DEMON_COLORS[i] : '#4a5568',
                  fontFamily: "'DM Mono', monospace",
                }}
              >
                {demon.strength.toFixed(2)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
