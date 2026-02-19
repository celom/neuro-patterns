import {
  createPredictiveHierarchy,
  type CycleTrace,
  type PredictiveHierarchy,
  type PredictiveLayer,
} from '@neuro-patterns/neuro-patterns';
import { useRef, useState } from 'react';
import { CodeBlock } from '../code-block';
import { Controls } from '../controls';
import { useSimulation } from '../use-simulation';

// ── Types ──────────────────────────────────────────────────────────────────

interface Vec2 {
  x: number;
  y: number;
}

type Phase = 'predict' | 'compare' | 'update';

interface State {
  position: Vec2;
  trace: CycleTrace<Vec2> | null;
  phase: Phase;
  trail: Vec2[];
  predictionTrail: Vec2[];
  regimeIndex: number;
  regimeStep: number;
  surpriseHistory: number[];
  totalSurprise: number;
  prevTotalSurprise: number;
  cycleCount: number;
  time: number;
}

// ── Vec2 helpers ───────────────────────────────────────────────────────────

function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}
function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}
function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}
function mag(v: Vec2): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}
const ZERO: Vec2 = { x: 0, y: 0 };

// ── Layer factory ─────────────────────────────────────────────────────────

function createVec2Layer(lr: number): PredictiveLayer<Vec2> {
  let estimate: Vec2 = ZERO;
  return {
    predict(context: Vec2): Vec2 {
      return add(scale(estimate, 0.6), scale(context, 0.4));
    },
    computeError(prediction: Vec2, actual: Vec2): Vec2 {
      return sub(actual, prediction);
    },
    update(error: Vec2): void {
      estimate = add(estimate, scale(error, lr));
    },
  };
}

// ── Display helper ────────────────────────────────────────────────────────

function getLayerDisplay(trace: CycleTrace<Vec2> | null, i: number) {
  if (!trace) return { prediction: ZERO, error: ZERO, errorMag: 0 };
  return {
    prediction: trace.predictions[i],
    error: trace.errors[i],
    errorMag: mag(trace.errors[i]),
  };
}

// ── Constants ──────────────────────────────────────────────────────────────

const LAYER_NAMES = ['Position', 'Velocity', 'Acceleration', 'Trajectory'];
const LAYER_DESCS = [
  'where the dot is (x, y)',
  'speed & direction',
  'change in velocity',
  'overall motion shape',
];
const LAYER_COUNT = 4;
const ERROR_REFS = [60, 12, 4, 1.5];
const CX = 200;
const CY = 150;
const TRAIL_LEN = 30;

const REGIMES = [
  { name: 'circle', label: 'Smooth Circle', duration: 60 },
  { name: 'linear', label: 'Linear Sweep', duration: 40 },
  { name: 'turn', label: 'Sharp Turn', duration: 30 },
  { name: 'figure8', label: 'Figure-8', duration: 80 },
] as const;

// ── Motion generator ───────────────────────────────────────────────────────

function getRegimePosition(regimeIdx: number, localStep: number): Vec2 {
  const regime = REGIMES[regimeIdx % REGIMES.length];
  switch (regime.name) {
    case 'circle': {
      const a = localStep * ((2 * Math.PI) / 60);
      return { x: CX + 80 * Math.cos(a), y: CY + 55 * Math.sin(a) };
    }
    case 'linear':
      return { x: 90 + localStep * 5.5, y: CY - 30 + localStep * 1.5 };
    case 'turn': {
      if (localStep < 15) {
        return { x: 140 + localStep * 6, y: CY - localStep * 3 };
      }
      const t = localStep - 15;
      return { x: 230 - t * 4, y: CY - 45 + t * 5 };
    }
    case 'figure8': {
      const a = localStep * ((2 * Math.PI) / 80);
      return { x: CX + 85 * Math.sin(a), y: CY + 50 * Math.sin(2 * a) };
    }
  }
}

// ── Phase metadata ─────────────────────────────────────────────────────────

const PHASE_META: Record<
  Phase,
  { label: string; badge: string; mechanism: string }
> = {
  predict: {
    label: 'PREDICT',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    mechanism: 'Each layer predicts what the layer below will report.',
  },
  compare: {
    label: 'COMPARE',
    badge: 'bg-red-500/15 border-red-500/30 text-red-400',
    mechanism: 'Prediction errors computed and propagated upward.',
  },
  update: {
    label: 'UPDATE',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    mechanism: 'Models adjusted proportional to error.',
  },
};

// ── Narratives ─────────────────────────────────────────────────────────────

function getRegimeLabel(s: State): string {
  return REGIMES[s.regimeIndex % REGIMES.length].label;
}

function getWhat(s: State): string {
  const { cycleCount, totalSurprise, prevTotalSurprise, position, trace } = s;

  if (cycleCount < 1)
    return 'The dot begins moving. The hierarchy has no model yet \u2014 every position is unexpected.';

  const pos = getLayerDisplay(trace, 0);
  const rising = totalSurprise > prevTotalSurprise + 20;
  const regime = getRegimeLabel(s);

  if (rising && pos.errorMag > 30)
    return `The motion pattern changed! Position layer expected (${pos.prediction.x.toFixed(0)}, ${pos.prediction.y.toFixed(0)}), saw (${position.x.toFixed(0)}, ${position.y.toFixed(0)}) \u2014 a genuine surprise.`;
  if (rising)
    return `The ${regime.toLowerCase()} motion is shifting. The model predicted a different trajectory.`;
  if (pos.errorMag < 5)
    return `Tracking the ${regime.toLowerCase()} smoothly. Predictions match reality \u2014 the hierarchy has learned this motion.`;
  if (pos.errorMag < 15)
    return `Following the ${regime.toLowerCase()}. Position error is shrinking as the velocity layer refines its estimate.`;
  return `The dot is at (${position.x.toFixed(0)}, ${position.y.toFixed(0)}). Each cycle brings predictions closer to the actual trajectory.`;
}

function getWhy(s: State): string {
  const { phase, totalSurprise, cycleCount } = s;

  if (phase === 'predict') {
    if (cycleCount < 1)
      return 'Building initial models. Even a rough velocity estimate lets the system anticipate the next position.';
    if (totalSurprise < 15)
      return 'Predictions flow downward. Trajectory tells Acceleration what to expect; Velocity tells Position where the dot should be.';
    return 'Each layer sends predictions down to the one below. If the prediction is right, the lower layer has nothing to report.';
  }

  if (phase === 'compare') {
    if (totalSurprise > 40)
      return 'Large mismatch. The error signal propagates upward \u2014 every layer above must update its model of the motion.';
    if (totalSurprise < 15)
      return 'Tiny residuals. Most of the motion is already predicted \u2014 only what the model got wrong travels up.';
    return "Bottom-up error signals carry only the residual \u2014 the part of the trajectory the model didn't predict.";
  }

  if (totalSurprise > 40)
    return 'Large errors force fast adaptation. The velocity and acceleration layers must restructure quickly.';
  if (totalSurprise < 15)
    return 'Micro-adjustments. The model is already accurate \u2014 learning slows to maintain stability.';
  return 'Each layer corrects itself proportional to its error. Higher layers learn slower for stability.';
}

function getImprovement(s: State): string {
  const { surpriseHistory, totalSurprise, prevTotalSurprise, cycleCount } = s;

  if (cycleCount < 2) return '';

  const delta = prevTotalSurprise - totalSurprise;
  const pct =
    prevTotalSurprise > 1 ? Math.abs(delta / prevTotalSurprise) * 100 : 0;

  if (delta > 15)
    return `Error dropped ${pct.toFixed(0)}% this cycle. The hierarchy is absorbing the motion pattern.`;
  if (delta > 5)
    return `Modest improvement (\u2212${pct.toFixed(0)}%). Velocity and acceleration layers are converging.`;
  if (delta < -15)
    return 'Error spiked \u2014 the motion changed. This IS the pattern detecting surprise; re-learning follows.';
  if (delta < -5)
    return 'Slight error increase. The trajectory is drifting from the learned model.';

  if (surpriseHistory.length > 6) {
    const early = surpriseHistory.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const late = surpriseHistory.slice(-3).reduce((a, b) => a + b, 0) / 3;
    if (late < early * 0.5)
      return 'Overall error has halved since start. The hierarchy now predicts this trajectory far better than its initial model.';
  }

  return `Stable tracking. The model maintains accuracy with minimal correction (error: ${totalSurprise.toFixed(1)}).`;
}

// ── Simulation ─────────────────────────────────────────────────────────────

function initState(): State {
  const startPos = getRegimePosition(0, 0);
  return {
    position: startPos,
    trace: null,
    phase: 'predict',
    trail: [startPos],
    predictionTrail: [startPos],
    regimeIndex: 0,
    regimeStep: 0,
    surpriseHistory: [],
    totalSurprise: 0,
    prevTotalSurprise: 0,
    cycleCount: 0,
    time: 0,
  };
}

function stepWithTrace(s: State, hierarchy: PredictiveHierarchy<Vec2>): State {
  const time = s.time + 1;

  if (s.phase === 'predict') {
    let regimeIndex = s.regimeIndex;
    let regimeStep = s.regimeStep + 1;
    const currentDuration = REGIMES[regimeIndex % REGIMES.length].duration;
    if (regimeStep >= currentDuration) {
      regimeIndex++;
      regimeStep = 0;
    }

    const position = getRegimePosition(regimeIndex, regimeStep);
    const trace = hierarchy.processWithTrace(position);
    const ghost = trace.predictions[0];

    const trail = [...s.trail, position].slice(-TRAIL_LEN);
    const predictionTrail = [...s.predictionTrail, ghost].slice(-TRAIL_LEN);

    return {
      ...s,
      position,
      trace,
      phase: 'compare',
      trail,
      predictionTrail,
      regimeIndex,
      regimeStep,
      time,
    };
  }

  if (s.phase === 'compare') {
    const totalSurprise = s.trace
      ? s.trace.errors.reduce((sum: number, e: Vec2) => sum + mag(e), 0)
      : 0;
    return { ...s, phase: 'update', totalSurprise, time };
  }

  // update phase
  const surpriseHistory = [...s.surpriseHistory, s.totalSurprise].slice(-30);

  return {
    ...s,
    phase: 'predict',
    surpriseHistory,
    prevTotalSurprise: s.totalSurprise,
    cycleCount: s.cycleCount + 1,
    time,
  };
}

// ── Challenge tab ──────────────────────────────────────────────────────────

const TRADITIONAL_CODE = `function predictPosition(history: Vec2[]) {
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  return {
    x: last.x + (last.x - prev.x),  // assume constant velocity
    y: last.y + (last.y - prev.y),
    // Fails on curves, accelerations, direction changes
    // No concept of "how surprised am I?"
    // Tuning smoothing factors is guesswork
  };
}`;

const PREDICTIVE_CODE = `import { createPredictiveHierarchy } from '@neuro-patterns/core';

const tracker = createPredictiveHierarchy({
  layers: [
    {
      // Position: where will the dot be?
      predict: prev => prev.pos + prev.vel * dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.pos += error * 0.2; }
    },
    {
      // Velocity: how is it moving?
      predict: pos => pos.delta / dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.vel += error * 0.15; }
    },
    {
      // Acceleration: is the motion changing?
      predict: vel => vel.delta / dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.accel += error * 0.1; }
    },
    {
      // Trajectory: what's the overall shape?
      predict: accel => accel.curvature,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.shape += error * 0.05; }
    },
  ],
});`;

const TRADITIONAL_PROBLEMS = [
  'Only linear \u2014 assumes constant velocity, fails on any curve',
  "No surprise detection \u2014 can't tell you when predictions go wrong",
  'Tuning nightmare \u2014 smoothing factors are guesswork, brittle per game',
  'No abstraction \u2014 speed, acceleration, trajectory all conflated',
];

const PREDICTIVE_WINS = [
  'Adapts to any motion \u2014 circles, zigzags, acceleration curves learned automatically',
  'Built-in surprise \u2014 each layer reports how wrong it was, per frame',
  'Zero config \u2014 no smoothing factors; learning rates are the only knobs',
  'Layered abstraction \u2014 test position prediction independently from velocity tracking',
];

const DX_METRICS = [
  { label: 'Curve Accuracy', before: 'linear only', after: 'any shape' },
  {
    label: 'Config Params',
    before: 'smoothing factors',
    after: 'zero (learns)',
  },
  { label: 'Surprise Detection', before: 'none', after: 'per layer' },
];

const PATTERN_MAP = [
  {
    layer: 'Position',
    brain: 'V1 simple cells',
    desc: 'Raw sensory input \u2192 where is the dot?',
  },
  {
    layer: 'Velocity',
    brain: 'MT / V5',
    desc: 'Motion extraction \u2192 speed and direction',
  },
  {
    layer: 'Acceleration',
    brain: 'MST',
    desc: 'Motion change detection \u2192 is it turning?',
  },
  {
    layer: 'Trajectory',
    brain: 'Parietal cortex',
    desc: 'Shape recognition \u2192 circle vs zigzag',
  },
];

function ChallengeContent() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[9px] font-bold uppercase tracking-widest text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
            Daily Challenge
          </span>
          <span className="text-[9px] text-slate-600 font-mono">
            #17 &middot; Intermediate
          </span>
        </div>
        <h3 className="text-base font-semibold tracking-tight mb-1.5">
          Trajectory Prediction
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Your game engine tracks player movement for prediction (hit detection,
          animation blending, network interpolation). Build a tracker that
          adapts to any movement pattern without hardcoded physics rules.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {['adaptive', 'hierarchical', 'zero-config', 'per-layer testing'].map(
            (tag) => (
              <span
                key={tag}
                className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
              >
                {tag}
              </span>
            ),
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; Linear Interpolation
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            predict.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {TRADITIONAL_PROBLEMS.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-red-400/50 text-[10px] mt-px shrink-0">
                &times;
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {p}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Predictive Loop &mdash; Hierarchical Error Correction
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            tracker.ts
          </span>
        </div>
        <CodeBlock code={PREDICTIVE_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {PREDICTIVE_WINS.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-emerald-400/60 text-[10px] mt-px shrink-0">
                &#10003;
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {w}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          DX Comparison
        </span>
        <div className="grid grid-cols-3 gap-3">
          {DX_METRICS.map((m, i) => (
            <div
              key={i}
              className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-3"
            >
              <div className="text-[9px] font-medium uppercase tracking-wider text-slate-500 mb-1.5">
                {m.label}
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] text-slate-600 line-through">
                  {m.before}
                </span>
                <span className="text-[10px] text-slate-600">&rarr;</span>
                <span className="text-[12px] font-medium text-emerald-400">
                  {m.after}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-violet-500/15 bg-violet-500/5 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/60 mb-1.5 block">
          Key Insight
        </span>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          The same principle the visual cortex uses to track a moving object:
          <strong className="text-slate-300">
            {' '}
            predict &rarr; compare &rarr; learn
          </strong>
          . Your tracker doesn&apos;t interpolate from history &mdash; it{' '}
          <em>models</em> the motion at multiple abstraction levels. Only
          genuine surprise (a turn, a stop) propagates upward as error.
        </p>
      </div>

      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-violet-400/70 w-20 text-right shrink-0">
                {m.layer}
              </span>
              <span className="text-[9px] text-slate-600 w-20 shrink-0">
                {m.brain}
              </span>
              <div className="h-px flex-1 bg-slate-700/30" />
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.desc}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the <strong className="text-slate-400">Simulation</strong>{' '}
          tab to see these same four layers tracking a moving dot &mdash; watch
          the prediction ghost converge on the actual position, then diverge
          when the motion pattern changes.
        </p>
      </div>
    </div>
  );
}

// ── Canvas visualization ───────────────────────────────────────────────────

function TrajectoryCanvas({ state }: { state: State }) {
  const { position, trace, phase, trail, predictionTrail, regimeIndex } = state;
  const pos = getLayerDisplay(trace, 0);
  const ghost = pos.prediction;
  const regime = REGIMES[regimeIndex % REGIMES.length];
  const showError = phase === 'compare';

  return (
    <svg
      viewBox="0 0 400 300"
      className="w-full rounded-lg border border-slate-700/40"
      style={{ background: '#0c0f14' }}
    >
      {/* Grid dots */}
      {Array.from({ length: 9 }, (_, xi) =>
        Array.from({ length: 6 }, (_, yi) => (
          <circle
            key={`${xi}-${yi}`}
            cx={40 + xi * 40}
            cy={30 + yi * 48}
            r={0.6}
            fill="rgba(148, 163, 184, 0.12)"
          />
        )),
      )}

      {/* Actual trail (fading segments) */}
      {trail.length > 1 &&
        trail
          .slice(1)
          .map((p, i) => (
            <line
              key={`t${i}`}
              x1={trail[i].x}
              y1={trail[i].y}
              x2={p.x}
              y2={p.y}
              stroke={`rgba(139, 92, 246, ${0.05 + (i / (trail.length - 1)) * 0.3})`}
              strokeWidth={1.5}
              strokeLinecap="round"
            />
          ))}

      {/* Prediction trail (fading dashed segments) */}
      {predictionTrail.length > 1 &&
        predictionTrail
          .slice(1)
          .map((p, i) => (
            <line
              key={`pt${i}`}
              x1={predictionTrail[i].x}
              y1={predictionTrail[i].y}
              x2={p.x}
              y2={p.y}
              stroke={`rgba(139, 92, 246, ${0.03 + (i / (predictionTrail.length - 1)) * 0.15})`}
              strokeWidth={1}
              strokeDasharray="3 2"
              strokeLinecap="round"
            />
          ))}

      {/* Error vector (prediction → actual) */}
      {showError && pos.errorMag > 2 && (
        <line
          x1={ghost.x}
          y1={ghost.y}
          x2={position.x}
          y2={position.y}
          stroke="rgba(239, 68, 68, 0.6)"
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      )}

      {/* Prediction ghost dot */}
      <circle cx={ghost.x} cy={ghost.y} r={6} fill="rgba(139, 92, 246, 0.25)" />

      {/* Actual dot glow + solid */}
      <circle
        cx={position.x}
        cy={position.y}
        r={10}
        fill="rgba(139, 92, 246, 0.12)"
      />
      <circle cx={position.x} cy={position.y} r={5} fill="rgb(139, 92, 246)" />

      {/* Regime label */}
      <text
        x={12}
        y={18}
        fill="rgba(148, 163, 184, 0.4)"
        fontSize={9}
        fontFamily="monospace"
      >
        {regime.label}
      </text>

      {/* Phase indicator */}
      <text
        x={388}
        y={18}
        fill={
          phase === 'predict'
            ? 'rgba(139, 92, 246, 0.5)'
            : phase === 'compare'
              ? 'rgba(239, 68, 68, 0.5)'
              : 'rgba(16, 185, 129, 0.5)'
        }
        fontSize={9}
        fontFamily="monospace"
        textAnchor="end"
      >
        {phase.toUpperCase()}
      </text>
    </svg>
  );
}

// ── Layer hierarchy panel ──────────────────────────────────────────────────

function LayerHierarchy({ state }: { state: State }) {
  const { trace, phase, cycleCount } = state;
  const hasError = phase !== 'predict' || cycleCount > 0;
  const errorVisible = phase === 'compare' || phase === 'update';

  return (
    <div className="space-y-0.5">
      {Array.from({ length: LAYER_COUNT }, (_, ri) => {
        const idx = LAYER_COUNT - 1 - ri;
        const layer = getLayerDisplay(trace, idx);
        const norm = Math.min(1, layer.errorMag / ERROR_REFS[idx]);
        const barColor =
          norm < 0.3
            ? 'rgba(16, 185, 129, 0.4)'
            : norm < 0.6
              ? 'rgba(251, 191, 36, 0.4)'
              : 'rgba(239, 68, 68, 0.4)';

        return (
          <div key={idx}>
            <div className="flex items-center gap-3">
              <div className="w-20 text-right">
                <div className="text-[11px] text-slate-400 font-mono leading-none">
                  {LAYER_NAMES[idx]}
                </div>
                <div className="text-[8px] text-slate-600 leading-tight">
                  {LAYER_DESCS[idx]}
                </div>
              </div>

              <div className="flex-1 relative h-6 bg-slate-800/50 rounded overflow-hidden">
                {errorVisible && hasError && (
                  <div
                    className="absolute inset-y-0 left-0 rounded transition-all duration-300"
                    style={{
                      width: `${norm * 100}%`,
                      backgroundColor: barColor,
                    }}
                  />
                )}
                <div className="absolute inset-0 flex items-center px-2 justify-between">
                  {errorVisible && hasError ? (
                    <>
                      <span className="text-[9px] text-white/40 font-mono">
                        err: {layer.errorMag.toFixed(1)}
                      </span>
                      {idx === 0 && (
                        <span className="text-[8px] text-white/25 font-mono">
                          ({layer.prediction.x.toFixed(0)},{' '}
                          {layer.prediction.y.toFixed(0)})
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[9px] font-mono text-slate-600">
                      {idx === 0
                        ? `pred: (${layer.prediction.x.toFixed(0)}, ${layer.prediction.y.toFixed(0)})`
                        : `pred: ${mag(layer.prediction).toFixed(1)}`}
                    </span>
                  )}
                </div>
              </div>

              <div className="w-10 text-right">
                {errorVisible && hasError ? (
                  <span
                    className={`text-[10px] font-mono transition-all duration-300 ${
                      norm > 0.6
                        ? 'text-red-400/80'
                        : norm > 0.3
                          ? 'text-amber-400/70'
                          : 'text-emerald-400/70'
                    }`}
                  >
                    {layer.errorMag.toFixed(1)}
                  </span>
                ) : (
                  <span className="text-[10px] font-mono text-slate-600">
                    &mdash;
                  </span>
                )}
              </div>
            </div>

            {/* Flow arrows between layers */}
            {ri < LAYER_COUNT - 1 && (
              <div className="flex items-center gap-3 my-0.5">
                <div className="w-20" />
                <div className="flex-1 flex justify-center gap-6 text-[9px]">
                  {phase === 'predict' && (
                    <span className="text-violet-400/60">
                      &#9660; predictions flow down
                    </span>
                  )}
                  {phase === 'compare' && (
                    <span className="text-red-400/60">
                      &#9650; errors flow up
                    </span>
                  )}
                  {phase === 'update' && (
                    <span className="text-emerald-400/50">
                      &#9679; adjusting models
                    </span>
                  )}
                </div>
                <div className="w-10" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export function PredictiveLoopViz() {
  const hierarchyRef = useRef<PredictiveHierarchy<Vec2> | null>(null);

  const sim = useSimulation(
    () => {
      hierarchyRef.current = createPredictiveHierarchy([
        createVec2Layer(0.4),
        createVec2Layer(0.25),
        createVec2Layer(0.15),
        createVec2Layer(0.1),
      ]);
      return initState();
    },
    (s) => stepWithTrace(s, hierarchyRef.current!),
    400,
  );
  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );
  const { surpriseHistory, totalSurprise } = sim.state;
  const phaseMeta = PHASE_META[sim.state.phase];
  const maxSurprise = Math.max(...surpriseHistory, 1);
  const improvement = getImprovement(sim.state);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Predictive Loop</h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Scenario: a dot moves across the canvas. The hierarchy learns its
          motion pattern &mdash; watch predictions converge and errors spike on
          surprise.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-5 border-b border-slate-800/60">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'simulation'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          Simulation
        </button>
        <button
          onClick={() => setActiveTab('challenge')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'challenge'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          In Practice
        </button>
      </div>

      {/* ── Simulation tab ── */}
      {activeTab === 'simulation' && (
        <>
          {/* Narrative panel */}
          <div className="mb-5 rounded-lg border border-slate-700/40 bg-slate-800/20 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex min-h-9 items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 shrink-0">
                  What
                </span>
                <p className="text-[12px] text-slate-300 leading-snug">
                  {getWhat(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex min-h-9 items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/70 shrink-0">
                  Why
                </span>
                <p className="text-[12px] text-slate-400 leading-snug">
                  {getWhy(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2 flex items-center gap-2">
              <span
                className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${phaseMeta.badge}`}
              >
                {phaseMeta.label}
              </span>
              <span className="text-[11px] text-slate-500">
                {phaseMeta.mechanism}
              </span>
            </div>
          </div>

          {/* Canvas */}
          <TrajectoryCanvas state={sim.state} />

          {/* Layer hierarchy */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                Layer Hierarchy
              </span>
              <span className="text-[9px] text-slate-600">
                high abstraction &rarr; low
              </span>
            </div>
            <LayerHierarchy state={sim.state} />
          </div>

          {/* Prediction accuracy sparkline */}
          {surpriseHistory.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                  Total Error
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {totalSurprise.toFixed(1)}
                </span>
              </div>
              <div className="flex gap-px items-end h-10 mb-2">
                {surpriseHistory.map((s, i) => (
                  <div
                    key={i}
                    className="flex-1 min-w-[4px] rounded-t transition-all duration-300"
                    style={{
                      height: `${Math.max(4, (s / maxSurprise) * 100)}%`,
                      backgroundColor: `rgba(239, 68, 68, ${0.15 + (s / maxSurprise) * 0.45})`,
                    }}
                  />
                ))}
              </div>

              {improvement && (
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-500/60 shrink-0">
                    Better?
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {improvement}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-violet-500" />
              <span>Actual position</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-violet-500/25" />
              <span>Prediction ghost</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded bg-red-500/60" />
              <span>Error vector</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded bg-violet-500/30" />
              <span>Trail</span>
            </div>
          </div>

          <Controls sim={sim as ReturnType<typeof useSimulation>} />
        </>
      )}

      {/* ── Challenge tab ── */}
      {activeTab === 'challenge' && <ChallengeContent />}
    </div>
  );
}
