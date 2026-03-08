import type { NeuralPattern } from './neural-pattern.js';

/**
 * A single level in a predictive hierarchy. Each layer generates
 * top-down predictions, measures the mismatch against actual input,
 * and updates its internal model from the error signal.
 */
export interface PredictiveLayer<T> {
  /** Generate a prediction from the given context. */
  predict(context: T): T;
  /** Measure the mismatch between a prediction and the actual value. */
  computeError(prediction: T, actual: T): T;
  /** Adjust the layer's internal model using the error signal. */
  update(error: T): void;
  /**
   * Optional: expose the layer's current internal state for
   * introspection. Supports composition with Observer, Narrative Self,
   * and Neuromodulatory Dial without requiring escape hatches.
   * Implementations that are genuinely opaque (e.g. neural network
   * weights) may omit this.
   */
  state?(): T;
}

/**
 * Options for iterative settling. The hierarchy runs predict-error-update
 * sweeps until the error convergence predicate is satisfied or the
 * iteration budget is exhausted — whichever comes first.
 */
export interface SettleOptions<T> {
  /** Maximum number of sweeps to run. */
  maxIterations: number;
  /**
   * Return true when the hierarchy has settled sufficiently.
   * Receives the current cycle's errors and the iteration index.
   * When omitted, the hierarchy always runs all maxIterations sweeps.
   */
  hasConverged?: (errors: T[], iteration: number) => boolean;
}

/**
 * A stack of {@link PredictiveLayer}s that iteratively refine an
 * internal model: predictions flow top-down, error signals flow
 * bottom-up.
 */
export interface PredictiveHierarchy<T> {
  /** The ordered layers, from bottom (closest to input) to top. */
  layers: PredictiveLayer<T>[];
  /**
   * Run one full predict-error-update sweep across all layers and
   * return the top layer's prediction. Equivalent to
   * `settle(input, { maxIterations: 1 }).output`.
   */
  process(input: T): T;
  /**
   * Run one full predict-error-update sweep and return a
   * {@link CycleTrace} capturing every intermediate value.
   */
  processWithTrace(input: T): CycleTrace<T>;
  /**
   * Iteratively run predict-error-update sweeps until convergence or
   * budget exhaustion. Returns a {@link SettlingTrace} containing
   * per-iteration snapshots. This is the primary API for predictive
   * coding — single-sweep `process()` is the degenerate case.
   */
  settle(input: T, options: SettleOptions<T>): SettlingTrace<T>;
}

/**
 * A trace of all intermediate values from one processing cycle.
 * Pure data — no callbacks, no side-channel observers.
 */
export interface CycleTrace<T> {
  /** Bottom-up evidence at each layer. `actuals[0]` is the raw input. */
  actuals: T[];
  /** Top-down predictions per layer. */
  predictions: T[];
  /** Per-layer errors from {@link PredictiveLayer.computeError}. */
  errors: T[];
  /** Top layer's post-update prediction (same as `process()` return). */
  output: T;
}

/**
 * The full record of an iterative settling run. Contains the trace
 * from each iteration and whether the hierarchy converged before
 * exhausting its iteration budget.
 */
export interface SettlingTrace<T> {
  /** Per-iteration cycle traces, in order. */
  iterations: CycleTrace<T>[];
  /** True if {@link SettleOptions.hasConverged} returned true. */
  converged: boolean;
  /** Number of iterations actually executed. */
  iterationCount: number;
  /** The final output (same as last iteration's output). */
  output: T;
}

/**
 * Create a {@link PredictiveHierarchy} from an ordered list of layers.
 * Each call to {@link PredictiveHierarchy.process} runs a bottom-up pass
 * to collect actuals, then a top-down pass to generate predictions,
 * compute errors, and update each layer.
 *
 * @param layers - Ordered from bottom (closest to raw input) to top.
 * @return A PredictiveHierarchy that orchestrates the full predictive loop.
 */
export function createPredictiveHierarchy<T>(
  layers: PredictiveLayer<T>[],
): PredictiveHierarchy<T> {
  function processWithTrace(input: T): CycleTrace<T> {
    // Bottom-up: collect evidence at each layer, starting from raw input
    const actuals: T[] = [input];
    for (let i = 0; i < layers.length - 1; i++) {
      actuals.push(layers[i].predict(actuals[i]));
    }

    // Top-down: generate predictions, compute errors, update
    const predictions: T[] = new Array(layers.length);
    const errors: T[] = new Array(layers.length);
    for (let i = layers.length - 1; i >= 0; i--) {
      const prediction = layers[i].predict(
        i < layers.length - 1 ? actuals[i + 1] : actuals[i],
      );
      const actual = actuals[i];
      const error = layers[i].computeError(prediction, actual);
      layers[i].update(error);
      predictions[i] = prediction;
      errors[i] = error;
    }

    // Return top layer's prediction as the hierarchy output
    const output = layers[layers.length - 1].predict(
      actuals[actuals.length - 1],
    );

    return { actuals, predictions, errors, output };
  }

  function settle(input: T, options: SettleOptions<T>): SettlingTrace<T> {
    const iterations: CycleTrace<T>[] = [];
    let converged = false;

    for (let i = 0; i < options.maxIterations; i++) {
      const trace = processWithTrace(input);
      iterations.push(trace);

      if (options.hasConverged?.(trace.errors, i)) {
        converged = true;
        break;
      }
    }

    const last = iterations[iterations.length - 1];
    return {
      iterations,
      converged,
      iterationCount: iterations.length,
      output: last.output,
    };
  }

  return {
    layers,
    processWithTrace,
    settle,
    process(input: T): T {
      return processWithTrace(input).output;
    },
  };
}

type PredictiveLoopParticipants = 'layer' | 'hierarchy';

/** Pattern descriptor for the Predictive Loop architecture. */
export const PREDICTIVE_LOOP: NeuralPattern<PredictiveLoopParticipants> = {
  name: 'Predictive Loop',
  intent:
    'Organize processing as a hierarchy of layers that iteratively generate top-down predictions and propagate bottom-up error signals to refine an internal model.',
  motivation:
    'Biological and artificial systems must build generative models of their inputs. By arranging layers that each predict the activity of the layer below and correct themselves from prediction errors, the system converges toward an accurate internal representation without a single global loss function.',
  participants: {
    layer: {
      name: 'PredictiveLayer',
      role: 'Generates predictions for the layer below and computes error signals from the mismatch between prediction and actual input.',
    },
    hierarchy: {
      name: 'PredictiveHierarchy',
      role: 'Chains layers so predictions flow top-down and errors flow bottom-up, orchestrating iterative conjecture-and-criticism cycles until the hierarchy settles.',
    },
  },
  collaborations: [
    {
      between: ['hierarchy', 'layer'],
      description:
        'The hierarchy drives each layer to predict, compute error, and update in a coordinated top-down then bottom-up sweep.',
    },
    {
      between: ['layer', 'layer'],
      description:
        'Each layer passes its prediction downward and receives error signals from the layer below.',
    },
  ],
  consequences: {
    benefits: [
      'Each layer learns a local generative model — no end-to-end backpropagation required.',
      'Naturally supports iterative refinement: multiple passes improve predictions.',
      'Errors at any level provide an intrinsic surprise/novelty signal.',
    ],
    liabilities: [
      'Convergence is not guaranteed for arbitrary layer implementations.',
      'Deep hierarchies can be slow to settle.',
      'Requires careful initialization to avoid divergent error signals.',
    ],
  },
  knownUses: [
    {
      model: 'Predictive Coding (Rao & Ballard 1999)',
      description:
        'Hierarchical model of visual cortex where each level predicts activity at the level below and only prediction errors propagate upward.',
    },
    {
      model: 'Helmholtz Machine (Dayan et al. 1995)',
      description:
        'Generative model trained with wake-sleep that uses top-down generation and bottom-up recognition.',
    },
  ],
  relatedPatterns: [
    'Global Workspace Broadcast',
    'Pandemonium Engine',
    'Memory Consolidation Loop',
    'Heterophenomenological Observer',
    'Adaptive Repertoire',
    'Neuromodulatory Dial',
    'Narrative Self Aggregator',
  ],
};
