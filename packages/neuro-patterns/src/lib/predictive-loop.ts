/** One level of a {@link PredictiveHierarchy}. */
export interface PredictiveLayer<T> {
  /**
   * Predict from `context`: the prediction of the layer above, or the
   * hierarchy input for the top layer.
   */
  predict(context: T): T;
  /**
   * Return the mismatch. `actual` is the error of the layer below, or the
   * hierarchy input for the bottom layer.
   */
  computeError(prediction: T, actual: T): T;
  /**
   * Adjust the layer's model. The hierarchy passes its current
   * {@link PredictiveHierarchy.precision} as `precision`.
   */
  update(error: T, precision?: number): void;
  /** Current internal state, for introspection. */
  state?(): T;
}

/** Stop conditions for {@link PredictiveHierarchy.settle}; whichever comes first. */
export interface SettleOptions<T> {
  /** Maximum sweeps. At least 1. */
  maxIterations: number;
  /**
   * Called after each sweep with its errors and 0-based index; `true`
   * stops settling. Omitted: run all `maxIterations` sweeps.
   */
  hasConverged?: (errors: T[], iteration: number) => boolean;
}

/**
 * Stack of {@link PredictiveLayer}s: predictions flow top-down, errors
 * bottom-up.
 */
export interface PredictiveHierarchy<T> {
  /** Bottom (closest to input) to top. */
  layers: PredictiveLayer<T>[];
  /**
   * Run one sweep and return {@link CycleTrace.output}. Same as
   * `settle(input, { maxIterations: 1 }).output`.
   */
  process(input: T): T;
  /** Run one sweep and return its {@link CycleTrace}. */
  processWithTrace(input: T): CycleTrace<T>;
  /** Run sweeps until {@link SettleOptions} stops them. */
  settle(input: T, options: SettleOptions<T>): SettlingTrace<T>;
  /**
   * Set the weight on prediction errors passed to every
   * {@link PredictiveLayer.update}. Applies from the next sweep; callable
   * detached.
   */
  setPrecision: (g: number) => void;
  /** Starts at 1. */
  precision(): number;
}

/** Intermediate values of one sweep, indexed by layer. */
export interface CycleTrace<T> {
  /** `actuals[0]` is the input; `actuals[i + 1]` is `errors[i]`. */
  actuals: T[];
  /**
   * Predictions before any update. The top layer predicts from the input;
   * layer `i` from `predictions[i + 1]`.
   */
  predictions: T[];
  /** `layers[i].computeError(predictions[i], actuals[i])`. */
  errors: T[];
  /** The bottom layer's prediction from a top-down pass after all updates. */
  output: T;
}

/** Record of a {@link PredictiveHierarchy.settle} run. */
export interface SettlingTrace<T> {
  /** One trace per sweep, in order. */
  iterations: CycleTrace<T>[];
  /** Whether {@link SettleOptions.hasConverged} returned `true`. */
  converged: boolean;
  iterationCount: number;
  /** The last iteration's output. */
  output: T;
}

/**
 * Create a {@link PredictiveHierarchy} over `layers`, ordered bottom to top.
 * Each sweep:
 *
 * 1. Top-down: each layer predicts from the prediction above; the top
 *    layer from the input.
 * 2. Bottom-up: each layer computes its error against the error below
 *    (the bottom layer against the input), then updates with the current
 *    precision.
 * 3. Top-down again; the bottom layer's prediction is the output.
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
