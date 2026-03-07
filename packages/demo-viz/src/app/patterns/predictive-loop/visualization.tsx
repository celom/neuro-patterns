import { useState, useEffect, useCallback, useRef } from 'react';
import {
  createSimulation,
  SENTENCES,
  type CycleSnapshot,
  type Simulation,
} from './simulation';

// ---------------------------------------------------------------------------
// Main Visualization Component
// ---------------------------------------------------------------------------

export function PredictiveLoopVisualization() {
  const simRef = useRef<Simulation | null>(null);
  const [noiseLevel, setNoiseLevel] = useState(0.45);
  const [speed, setSpeed] = useState(500); // ms per cycle
  const [playing, setPlaying] = useState(false);
  const [snapshot, setSnapshot] = useState<CycleSnapshot | null>(null);
  const [phase, setPhase] = useState<
    'idle' | 'bottom-up' | 'top-down' | 'update'
  >('idle');
  const intervalRef = useRef<number | null>(null);

  // Initialize simulation
  // Initialize once — noiseLevel captured at mount time intentionally
  useEffect(() => {
    const sim = createSimulation({
      sentence: SENTENCES.primary,
      noiseLevel,
    });
    simRef.current = sim;
    setSnapshot(sim.snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doStep = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;

    // Animate phases
    setPhase('bottom-up');
    setTimeout(() => setPhase('top-down'), speed * 0.25);
    setTimeout(() => {
      setPhase('update');
      const snap = sim.step();
      setSnapshot(snap);
      setTimeout(() => setPhase('idle'), speed * 0.15);
    }, speed * 0.5);
  }, [speed]);

  // Auto-play loop
  useEffect(() => {
    if (playing) {
      intervalRef.current = window.setInterval(doStep, speed);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [playing, speed, doStep]);

  const handleReset = useCallback(() => {
    setPlaying(false);
    simRef.current?.reset({ noiseLevel });
    setSnapshot(simRef.current?.snapshot ?? null);
    setPhase('idle');
  }, [noiseLevel]);

  const handleNoiseChange = useCallback(
    (val: number) => {
      setNoiseLevel(val);
      if (simRef.current && simRef.current.cycle === 0) {
        simRef.current.reset({ noiseLevel: val });
        setSnapshot(simRef.current.snapshot);
      }
    },
    [],
  );

  const handleSurprise = useCallback(() => {
    const sim = simRef.current;
    if (!sim) return;
    const sentences = [
      SENTENCES.surprise1,
      SENTENCES.surprise2,
      SENTENCES.surprise3,
    ];
    const current = sim.config.sentence;
    const other = sentences.find((s) => s !== current) ?? sentences[0];
    sim.injectSurprise(other);
    // Immediately step to show the error spike
    const snap = sim.step();
    setSnapshot(snap);
  }, []);

  if (!snapshot) return null;

  const layerNames = ['Features', 'Letters', 'Words'] as const;
  const layerDescriptions = [
    'Conjectures glyph shapes from pixel evidence',
    'Conjectures letter identities from feature evidence',
    'Conjectures words from letter + context evidence',
  ];

  return (
    <div className="flex flex-col gap-4 max-w-4xl mx-auto">
      {/* Interpretation label (anti-Cartesian) */}
      <div className="text-center">
        <span className="text-[10px] uppercase tracking-widest text-text-muted">
          Your interpretation (not the system's)
        </span>
        <div className="font-mono text-xl tracking-[0.2em] text-text-primary mt-1">
          {snapshot.resolvedText}
        </div>
      </div>

      {/* Layer Stack — from top (Words) to bottom (Features) */}
      <div className="flex flex-col gap-0">
        {[2, 1, 0].map((layerIdx) => {
          const layer = snapshot.layers[layerIdx];
          const isActive =
            (phase === 'bottom-up' && layerIdx === 0) ||
            (phase === 'top-down' && layerIdx === 2) ||
            phase === 'update';

          return (
            <div key={layerIdx}>
              {/* Arrow between layers */}
              {layerIdx < 2 && (
                <FlowArrows phase={phase} layerIdx={layerIdx} />
              )}
              <LayerBand
                name={layerNames[layerIdx]}
                description={layerDescriptions[layerIdx]}
                state={layer}
                errorHistory={snapshot.errorHistory[layerIdx]}
                isActive={isActive}
                phase={phase}
                degradedText={
                  layerIdx === 0 ? simRef.current?.degradedText : undefined
                }
              />
            </div>
          );
        })}
      </div>

      {/* Raw Input */}
      <div className="bg-surface-raised border border-border-subtle rounded-md px-4 py-2">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] uppercase tracking-wider text-text-muted">
            Raw Input (degraded signal)
          </span>
        </div>
        <div className="font-mono text-sm tracking-[0.15em] text-axon-400">
          {simRef.current?.degradedText ?? ''}
        </div>
      </div>

      {/* Controls */}
      <ControlBar
        cycle={snapshot.cycle}
        playing={playing}
        speed={speed}
        noiseLevel={noiseLevel}
        onStep={doStep}
        onPlayPause={() => setPlaying((p) => !p)}
        onSpeedChange={setSpeed}
        onNoiseChange={handleNoiseChange}
        onSurprise={handleSurprise}
        onReset={handleReset}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Layer Band
// ---------------------------------------------------------------------------

interface LayerBandProps {
  name: string;
  description: string;
  state: CycleSnapshot['layers'][0];
  errorHistory: number[];
  isActive: boolean;
  phase: string;
  degradedText?: string;
}

function LayerBand({
  name,
  description,
  state,
  errorHistory,
  isActive,
  phase,
  degradedText,
}: LayerBandProps) {
  const CHARSET =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789!@#$%&?.,-\'';

  return (
    <div
      className={`bg-surface-raised border border-border-subtle rounded-md px-4 py-3 transition-all duration-300 ${
        isActive ? 'ring-1 ring-neural-700/40' : ''
      }`}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-neural-400 uppercase tracking-wider">
            {name}
          </span>
          <span className="text-[10px] text-text-muted">{description}</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Error total */}
          <span className="text-[10px] text-text-muted">
            err:{' '}
            <span className="text-synapse-400 font-mono">
              {state.totalError.toFixed(2)}
            </span>
          </span>
          {/* Sparkline */}
          <Sparkline data={errorHistory} width={80} height={20} />
        </div>
      </div>

      {/* Character cells */}
      <div className="flex gap-[2px] flex-wrap">
        {state.conjecture.map((charIdx, pos) => {
          const char = CHARSET[charIdx] ?? '?';
          const err = state.error[pos];
          const hard = state.hardness[pos];
          const isSpace = char === ' ';

          // Degraded char for feature layer comparison
          const degradedChar = degradedText?.[pos];
          const hasMismatch = degradedChar
            ? degradedChar !== char
            : err > 0.3;

          return (
            <div
              key={pos}
              className="relative flex flex-col items-center"
              style={{ minWidth: isSpace ? '12px' : '20px' }}
            >
              {/* Conjecture character */}
              <div
                className={`font-mono text-sm leading-none px-[3px] py-[2px] rounded transition-all duration-300 ${
                  hasMismatch
                    ? 'text-synapse-300 bg-synapse-900/20'
                    : 'text-neural-300 bg-neural-900/20'
                }`}
                style={{
                  opacity: 0.4 + hard * 0.6,
                }}
              >
                {isSpace ? '\u00A0' : char}
              </div>
              {/* Hardness bar */}
              <div className="w-full h-[2px] mt-[2px] bg-surface-overlay rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    hard > 0.7
                      ? 'bg-neural-500'
                      : hard > 0.4
                        ? 'bg-neural-700'
                        : 'bg-synapse-700/50'
                  }`}
                  style={{ width: `${hard * 100}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Hardness legend */}
      <div className="flex items-center gap-2 mt-1">
        <span className="text-[9px] text-text-muted">Hard to vary:</span>
        <div className="flex items-center gap-1">
          <div className="w-2 h-1.5 rounded-sm bg-synapse-700/50" />
          <span className="text-[9px] text-text-muted">soft</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2 h-1.5 rounded-sm bg-neural-500" />
          <span className="text-[9px] text-text-muted">hard</span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Flow Arrows (between layers)
// ---------------------------------------------------------------------------

function FlowArrows({
  phase,
  layerIdx,
}: {
  phase: string;
  layerIdx: number;
}) {
  const showPrediction = phase === 'top-down' && layerIdx < 2;
  const showError = phase === 'bottom-up' && layerIdx >= 0;

  return (
    <div className="flex items-center justify-center gap-6 h-6 relative">
      {/* Prediction arrow (top-down, neural-blue) */}
      <div
        className={`flex items-center gap-1 transition-opacity duration-300 ${
          showPrediction ? 'opacity-100' : 'opacity-20'
        }`}
      >
        <span className="text-[9px] text-neural-500">conjecture</span>
        <svg width="16" height="12" viewBox="0 0 16 12">
          <path
            d="M8 1 L8 9 M4 6 L8 10 L12 6"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
            className="text-neural-500"
          />
        </svg>
      </div>

      {/* Error arrow (bottom-up, synapse-pink) */}
      <div
        className={`flex items-center gap-1 transition-opacity duration-300 ${
          showError ? 'opacity-100' : 'opacity-20'
        }`}
      >
        <svg width="16" height="12" viewBox="0 0 16 12">
          <path
            d="M8 11 L8 3 M4 6 L8 2 L12 6"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
            className="text-synapse-500"
          />
        </svg>
        <span className="text-[9px] text-synapse-500">refutation</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sparkline
// ---------------------------------------------------------------------------

function Sparkline({
  data,
  width,
  height,
}: {
  data: number[];
  width: number;
  height: number;
}) {
  if (data.length < 2) {
    return (
      <div
        style={{ width, height }}
        className="bg-surface-overlay rounded-sm"
      />
    );
  }

  const max = Math.max(...data, 0.01);
  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - (v / max) * (height - 2) - 1;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg width={width} height={height} className="shrink-0">
      <polyline
        points={points}
        fill="none"
        stroke="var(--color-synapse-500)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Control Bar
// ---------------------------------------------------------------------------

interface ControlBarProps {
  cycle: number;
  playing: boolean;
  speed: number;
  noiseLevel: number;
  onStep: () => void;
  onPlayPause: () => void;
  onSpeedChange: (ms: number) => void;
  onNoiseChange: (level: number) => void;
  onSurprise: () => void;
  onReset: () => void;
}

function ControlBar({
  cycle,
  playing,
  speed,
  noiseLevel,
  onStep,
  onPlayPause,
  onSpeedChange,
  onNoiseChange,
  onSurprise,
  onReset,
}: ControlBarProps) {
  return (
    <div className="bg-surface-raised border border-border-subtle rounded-md px-4 py-3">
      <div className="flex flex-wrap items-center gap-4">
        {/* Cycle counter */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-text-muted">
            Cycle
          </span>
          <span className="font-mono text-sm text-text-primary tabular-nums">
            {cycle}
          </span>
        </div>

        {/* Step / Play buttons */}
        <div className="flex items-center gap-1">
          <button
            onClick={onStep}
            disabled={playing}
            className="px-2.5 py-1 text-xs font-medium bg-neural-900/40 hover:bg-neural-800/40 text-neural-300 rounded transition-colors disabled:opacity-40"
          >
            Step
          </button>
          <button
            onClick={onPlayPause}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
              playing
                ? 'bg-synapse-900/40 hover:bg-synapse-800/40 text-synapse-300'
                : 'bg-neural-900/40 hover:bg-neural-800/40 text-neural-300'
            }`}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
        </div>

        {/* Speed slider */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-text-muted">Speed</span>
          <input
            type="range"
            min={100}
            max={1500}
            step={100}
            value={1600 - speed}
            onChange={(e) => onSpeedChange(1600 - Number(e.target.value))}
            className="w-16 accent-neural-500 h-1"
          />
        </div>

        {/* Noise slider */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-text-muted">Noise</span>
          <input
            type="range"
            min={0}
            max={80}
            value={noiseLevel * 100}
            onChange={(e) => onNoiseChange(Number(e.target.value) / 100)}
            className="w-16 accent-synapse-500 h-1"
          />
          <span className="text-[10px] font-mono text-text-muted tabular-nums">
            {Math.round(noiseLevel * 100)}%
          </span>
        </div>

        {/* Surprise + Reset */}
        <div className="flex items-center gap-1 ml-auto">
          <button
            onClick={onSurprise}
            className="px-2.5 py-1 text-xs font-medium bg-synapse-900/30 hover:bg-synapse-800/30 text-synapse-300 rounded transition-colors"
          >
            Inject Surprise
          </button>
          <button
            onClick={onReset}
            className="px-2.5 py-1 text-xs font-medium bg-surface-overlay hover:bg-border-subtle text-text-secondary rounded transition-colors"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
