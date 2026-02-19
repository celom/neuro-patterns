import {
  createPredictiveHierarchy,
  type CycleTrace,
  type PredictiveHierarchy,
  type PredictiveLayer,
} from '@neuro-patterns/neuro-patterns';

// ── Constants ──────────────────────────────────────────────────────────────

export const LAYER_NAMES = [
  'Position',
  'Velocity',
  'Acceleration',
  'Trajectory',
];
export const LAYER_DESCS = [
  'where the dot is (x, y)',
  'speed & direction',
  'change in velocity',
  'overall motion shape',
];
export const LAYER_COUNT = 4;
export const ERROR_REFS = [60, 12, 4, 1.5];
export const CX = 200;
export const CY = 150;
export const TRAIL_LEN = 30;

export const MOTION_PATTERNS = [
  { name: 'circle', label: 'Smooth Circle', duration: 60 },
  { name: 'linear', label: 'Linear Sweep', duration: 40 },
  { name: 'turn', label: 'Sharp Turn', duration: 30 },
  { name: 'figure8', label: 'Figure-8', duration: 80 },
] as const;

export const PHASE_META: Record<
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

// ── Types ──────────────────────────────────────────────────────────────────

export interface Vector {
  x: number;
  y: number;
}

export type Phase = 'predict' | 'compare' | 'update';

export interface State {
  position: Vector;
  trace: CycleTrace<Vector> | null;
  phase: Phase;
  trail: Vector[];
  predictionTrail: Vector[];
  regimeIndex: number;
  regimeStep: number;
  surpriseHistory: number[];
  totalSurprise: number;
  prevTotalSurprise: number;
  cycleCount: number;
  time: number;
}

export type LayerMode = 'track' | 'forecast';

// ── Tracking helpers ───────────────────────────────────────────────────────────

/**
 * Trace of a single process cycle, capturing actuals, predictions, and errors
 */
export function add(a: Vector, b: Vector): Vector {
  return { x: a.x + b.x, y: a.y + b.y };
}
/**
 * Element-wise vector addition. Used for computing predictions and errors in the hierarchy.
 */
function sub(a: Vector, b: Vector): Vector {
  return { x: a.x - b.x, y: a.y - b.y };
}
/**
 * Element-wise vector subtraction. Used for computing predictions and errors in the hierarchy.
 */
export function scale(v: Vector, s: number): Vector {
  return { x: v.x * s, y: v.y * s };
}
/**
 * Scalar multiplication of a vector. Used for adjusting predictions and errors by learning rates.
 */
export function mag(v: Vector): number {
  return Math.sqrt(v.x * v.x + v.y * v.y);
}
export const ZERO: Vector = { x: 0, y: 0 };

// ── Layer factories ──────────────────────────────────────────────────────

function createTrackingLayer(lr: number): PredictiveLayer<Vector> {
  let estimate: Vector = ZERO;
  return {
    predict(context: Vector): Vector {
      return add(scale(estimate, 0.6), scale(context, 0.4));
    },
    computeError(prediction: Vector, actual: Vector): Vector {
      return sub(actual, prediction);
    },
    update(error: Vector): void {
      estimate = add(estimate, scale(error, lr));
    },
  };
}

function createForecastLayer(lr: number): PredictiveLayer<Vector> {
  let estimate: Vector = ZERO;
  let prevActual: Vector | null = null;
  let actualVelocity: Vector = ZERO;

  return {
    predict(context) {
      // 2x velocity: extrapolate one step ahead of current
      const forecast = add(estimate, scale(actualVelocity, 3));
      return add(scale(forecast, 0.7), scale(context, 0.3));
    },
    computeError(prediction, actual) {
      // Track the actual's velocity (not the estimate's correction rate)
      if (prevActual) {
        actualVelocity = sub(actual, prevActual);
      }
      prevActual = actual;
      return sub(actual, prediction);
    },
    update(error) {
      estimate = add(estimate, scale(error, lr));
    },
  };
}

// ── Hierarchy builder ────────────────────────────────────────────────────

const LEARNING_RATES = [0.4, 0.25, 0.15, 0.1];

export function buildHierarchy(mode: LayerMode): PredictiveHierarchy<Vector> {
  const factory = mode === 'track' ? createTrackingLayer : createForecastLayer;
  return createPredictiveHierarchy(LEARNING_RATES.map(factory));
}

// ── Display helper ────────────────────────────────────────────────────────

export function getLayerTrace(trace: CycleTrace<Vector> | null, i: number) {
  if (!trace) return { prediction: ZERO, error: ZERO, errorMag: 0 };
  return {
    prediction: trace.predictions[i],
    error: trace.errors[i],
    errorMag: mag(trace.errors[i]),
  };
}

// ── Motion generator ───────────────────────────────────────────────────────

export function getRegimePosition(
  regimeIdx: number,
  localStep: number,
): Vector {
  const motion = MOTION_PATTERNS[regimeIdx % MOTION_PATTERNS.length];
  switch (motion.name) {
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

// ── Narratives ─────────────────────────────────────────────────────────────

function getRegimeLabel(s: State): string {
  return MOTION_PATTERNS[s.regimeIndex % MOTION_PATTERNS.length].label;
}

export function getWhat(s: State): string {
  const { cycleCount, totalSurprise, prevTotalSurprise, position, trace } = s;

  if (cycleCount < 1)
    return 'The dot begins moving. The hierarchy has no model yet — every position is unexpected.';

  const pos = getLayerTrace(trace, 0);
  const rising = totalSurprise > prevTotalSurprise + 20;
  const regime = getRegimeLabel(s);

  if (rising && pos.errorMag > 30)
    return `The motion pattern changed! Position layer expected (${pos.prediction.x.toFixed(0)}, ${pos.prediction.y.toFixed(0)}), saw (${position.x.toFixed(0)}, ${position.y.toFixed(0)}) — a genuine surprise.`;
  if (rising)
    return `The ${regime.toLowerCase()} motion is shifting. The model predicted a different trajectory.`;
  if (pos.errorMag < 5)
    return `Tracking the ${regime.toLowerCase()} smoothly. Predictions match reality — the hierarchy has learned this motion.`;
  if (pos.errorMag < 15)
    return `Following the ${regime.toLowerCase()}. Position error is shrinking as the velocity layer refines its estimate.`;
  return `The dot is at (${position.x.toFixed(0)}, ${position.y.toFixed(0)}). Each cycle brings predictions closer to the actual trajectory.`;
}

export function getWhy(s: State): string {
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
      return 'Large mismatch. The error signal propagates upward — every layer above must update its model of the motion.';
    if (totalSurprise < 15)
      return 'Tiny residuals. Most of the motion is already predicted — only what the model got wrong travels up.';
    return "Bottom-up error signals carry only the residual — the part of the trajectory the model didn't predict.";
  }

  if (totalSurprise > 40)
    return 'Large errors force fast adaptation. The velocity and acceleration layers must restructure quickly.';
  if (totalSurprise < 15)
    return 'Micro-adjustments. The model is already accurate — learning slows to maintain stability.';
  return 'Each layer corrects itself proportional to its error. Higher layers learn slower for stability.';
}

export function getImprovement(s: State): string {
  const { surpriseHistory, totalSurprise, prevTotalSurprise, cycleCount } = s;

  if (cycleCount < 2) return '';

  const delta = prevTotalSurprise - totalSurprise;
  const pct =
    prevTotalSurprise > 1 ? Math.abs(delta / prevTotalSurprise) * 100 : 0;

  if (delta > 15)
    return `Error dropped ${pct.toFixed(0)}% this cycle. The hierarchy is absorbing the motion pattern.`;
  if (delta > 5)
    return `Modest improvement (−${pct.toFixed(0)}%). Velocity and acceleration layers are converging.`;
  if (delta < -15)
    return 'Error spiked — the motion changed. This IS the pattern detecting surprise; re-learning follows.';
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

export function initState(): State {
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

export function stepWithTrace(
  s: State,
  hierarchy: PredictiveHierarchy<Vector>,
): State {
  const time = s.time + 1;

  if (s.phase === 'predict') {
    let regimeIndex = s.regimeIndex;
    let regimeStep = s.regimeStep + 1;
    const currentDuration =
      MOTION_PATTERNS[regimeIndex % MOTION_PATTERNS.length].duration;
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
      ? s.trace.errors.reduce((sum: number, e: Vector) => sum + mag(e), 0)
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
