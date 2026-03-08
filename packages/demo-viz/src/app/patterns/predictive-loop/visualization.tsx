import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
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

      {/* Source code panel */}
      <Collapsible label="View Source — simulation engine">
        <SourcePanel />
      </Collapsible>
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

// ---------------------------------------------------------------------------
// Collapsible
// ---------------------------------------------------------------------------

function Collapsible({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border border-border-subtle rounded-md overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-raised hover:bg-surface-overlay transition-colors text-left"
      >
        <span className="text-xs font-medium text-text-secondary">
          {label}
        </span>
        <svg
          width="12"
          height="12"
          viewBox="0 0 12 12"
          className={`text-text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        >
          <path
            d="M3 4.5 L6 7.5 L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {open && <div>{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Source Panel — the simulation code that drives the visualization
// ---------------------------------------------------------------------------

function SourcePanel() {
  return (
    <div className="border-t border-border-subtle">
      {/* Simulation engine — how layers implement the library interface */}
      <div className="px-4 py-2 border-b border-border-subtle bg-surface-raised">
        <span className="text-[10px] uppercase tracking-wider text-text-muted">
          simulation.ts — layer implementations
        </span>
      </div>
      <pre className="px-4 py-3 text-[11px] font-mono leading-relaxed overflow-x-auto text-text-secondary bg-surface max-h-[420px] overflow-y-auto">
        <code>{SIMULATION_SOURCE}</code>
      </pre>

      {/* Visualization wiring — how the UI drives the simulation */}
      <div className="px-4 py-2 border-t border-b border-border-subtle bg-surface-raised">
        <span className="text-[10px] uppercase tracking-wider text-text-muted">
          visualization.tsx — driving the simulation
        </span>
      </div>
      <pre className="px-4 py-3 text-[11px] font-mono leading-relaxed overflow-x-auto text-text-secondary bg-surface max-h-[320px] overflow-y-auto">
        <code>{VIZ_WIRING_SOURCE}</code>
      </pre>
    </div>
  );
}

const SIMULATION_SOURCE = `import {
  createPredictiveHierarchy,
  type PredictiveLayer,
  type PredictiveHierarchy,
  type CycleTrace,
} from '@neuro-patterns/neuro-patterns';

type BeliefMatrix = number[][]; // [charPosition][charsetIndex]

// ── Each layer implements the library's PredictiveLayer<BeliefMatrix> ────────

function createBeliefLayer(lr: number, n: number): InstrumentedLayer {
  const beliefs: BeliefMatrix = uniformBeliefs(n);

  return {
    predict(_context: BeliefMatrix): BeliefMatrix {
      return beliefs;   // Conjecture: "here is what I believe each char is"
    },
    computeError(pred: BeliefMatrix, actual: BeliefMatrix): BeliefMatrix {
      return pred.map((row, i) =>
        row.map((p, c) => (actual[i]?.[c] ?? 0) - p)  // Refutation signal
      );
    },
    update(error: BeliefMatrix): void {
      for (let i = 0; i < beliefs.length; i++) {
        for (let c = 0; c < beliefs[i].length; c++)
          beliefs[i][c] += lr * (error[i]?.[c] ?? 0);  // Theory revision
        normalize(beliefs[i]);
      }
    },
    getBeliefs() { return beliefs; },    // Exposed for visualization
    resize(n: number) { /* ... */ },     // Resize for surprise injection
  };
}

// Word layer extends base with dictionary priors (top-down context)
function createWordLayer(lr: number, n: number, getLetterBeliefs: () => BeliefMatrix) {
  const base = createBeliefLayer(lr, n);
  return {
    ...base,
    predict(context: BeliefMatrix): BeliefMatrix {
      applyWordPriors(base.getBeliefs(), getLetterBeliefs());
      return base.predict(context);
    },
  };
}

// ── Wire three layers into the library's hierarchy ───────────────────────────

const featureLayer = createBeliefLayer(0.4, n);    // fast — raw glyphs
const letterLayer  = createBeliefLayer(0.2, n);    // medium — letter identities
const wordLayer    = createWordLayer(0.08, n,      // slow — word-level priors
                       () => letterLayer.getBeliefs());

const hierarchy: PredictiveHierarchy<BeliefMatrix> =
  createPredictiveHierarchy([featureLayer, letterLayer, wordLayer]);

// Each step calls hierarchy.processWithTrace(inputFeatures) which runs:
//   1. Bottom-up: collect actuals from input through each layer
//   2. Top-down: predict → computeError → update at each layer
const trace: CycleTrace<BeliefMatrix> = hierarchy.processWithTrace(inputFeatures);`;

const VIZ_WIRING_SOURCE = `import {
  createSimulation, SENTENCES,
  type Simulation, type CycleSnapshot,
} from './simulation';

// createSimulation() wraps the layers + hierarchy shown above.
const sim: Simulation = createSimulation({
  sentence: SENTENCES.primary,     // "THE BRAIN PREDICTS"
  noiseLevel: 0.45,                // 45% of characters degraded
});

// sim.degradedText → "7#E BR@!N PR3D!CT$"  (the noisy input)
// sim.hierarchy    → PredictiveHierarchy<BeliefMatrix> from the library

// step() calls hierarchy.processWithTrace() + top-down refinement
const snap: CycleSnapshot = sim.step();

// snap.layers[0..2]  — per-layer { conjecture, evidence, error, hardness }
// snap.resolvedText   — word layer's best guess as a string
// snap.errorHistory   — per-layer error over all cycles (for sparklines)
// snap.libraryTrace   — the raw CycleTrace from processWithTrace()

// Reset with different noise:
sim.reset({ noiseLevel: 0.7 });

// Inject surprise — swap sentence, keep layer beliefs, watch error spike:
sim.injectSurprise(SENTENCES.surprise2);  // "ERRORS DRIVE LEARNING"
const spiked = sim.step();                // errors spike, then re-converge`;

// ---------------------------------------------------------------------------
// Control Bar
// ---------------------------------------------------------------------------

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
