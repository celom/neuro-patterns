/**
 * A single level in a predictive hierarchy. Each layer predicts its
 * bottom-up evidence from a top-down context, measures the mismatch,
 * and updates its internal model from the error signal.
 */
export interface PredictiveLayer<T> {
  /**
   * Generate a prediction from the given context. In a hierarchy the
   * context is the prediction of the layer above; the top layer's
   * context is the hierarchy input.
   */
  predict(context: T): T;
  /**
   * Measure the mismatch between a prediction and the actual value.
   * In a hierarchy the actual is the error of the layer below; the
   * bottom layer's actual is the hierarchy input.
   */
  computeError(prediction: T, actual: T): T;
  /**
   * Adjust the layer's internal model using the error signal.
   * `precision` is the hierarchy's current weight on prediction errors
   * ({@link PredictiveHierarchy.precision}); a precision-weighted layer
   * scales its adjustment by it.
   */
  update(error: T, precision?: number): void;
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
 * bottom-up. Each layer predicts the error of the layer below, given
 * the prediction of the layer above as context.
 */
export interface PredictiveHierarchy<T> {
  /** The ordered layers, from bottom (closest to input) to top. */
  layers: PredictiveLayer<T>[];
  /**
   * Run one full predict-error-update sweep across all layers and
   * return the hierarchy's post-update prediction of the input
   * ({@link CycleTrace.output}). Equivalent to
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
  /**
   * Set the precision: the weight on prediction errors, passed to every
   * {@link PredictiveLayer.update} from the next sweep on. Callable
   * detached from the hierarchy.
   */
  setPrecision: (g: number) => void;
  /** The current precision. Starts at 1. */
  precision(): number;
}

/**
 * A trace of all intermediate values from one processing cycle.
 * Pure data.
 */
export interface CycleTrace<T> {
  /**
   * Bottom-up evidence per layer. `actuals[0]` is the raw input;
   * `actuals[i + 1]` is `errors[i]`.
   */
  actuals: T[];
  /**
   * Top-down predictions per layer, generated before any update. The
   * top layer predicts from the raw input; layer `i` predicts from
   * `predictions[i + 1]`.
   */
  predictions: T[];
  /**
   * Per-layer errors:
   * `layers[i].computeError(predictions[i], actuals[i])`.
   */
  errors: T[];
  /**
   * The bottom layer's prediction from a top-down pass run after all
   * updates: the hierarchy's post-update prediction of the input
   * (same as `process()` return).
   */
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
 * Each sweep runs three steps:
 *
 * 1. Top-down: the top layer predicts from the input; every other layer
 *    predicts from the prediction of the layer above.
 * 2. Bottom-up: the bottom layer computes its error against the input;
 *    every other layer computes its error against the error of the
 *    layer below. Each layer updates from its error and the current
 *    precision.
 * 3. Top-down again with the updated layers; the bottom layer's
 *    prediction is the output.
 *
 * @param layers - Ordered from bottom (closest to raw input) to top.
 * @return A PredictiveHierarchy that orchestrates the full predictive loop.
 */
export function createPredictiveHierarchy<T>(
  layers: PredictiveLayer<T>[],
): PredictiveHierarchy<T> {
  let precision = 1;

  function predictTopDown(input: T): T[] {
    const predictions: T[] = new Array(layers.length);
    let context = input;
    for (let i = layers.length - 1; i >= 0; i--) {
      predictions[i] = layers[i].predict(context);
      context = predictions[i];
    }
    return predictions;
  }

  function processWithTrace(input: T): CycleTrace<T> {
    const predictions = predictTopDown(input);

    const actuals: T[] = new Array(layers.length);
    const errors: T[] = new Array(layers.length);
    let actual = input;
    for (let i = 0; i < layers.length; i++) {
      actuals[i] = actual;
      errors[i] = layers[i].computeError(predictions[i], actual);
      layers[i].update(errors[i], precision);
      actual = errors[i];
    }

    const output = predictTopDown(input)[0];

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
    setPrecision(g: number): void {
      precision = g;
    },
    precision(): number {
      return precision;
    },
  };
}
