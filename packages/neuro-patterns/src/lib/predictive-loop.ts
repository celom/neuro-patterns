/**
 * One level of a {@link PredictiveHierarchy}. Holds a state, the signal of
 * its level, and predicts the signal of the level below: the hierarchy input
 * for the bottom layer, the state of the layer below otherwise.
 */
export interface PredictiveLayer<T> {
  /** Prediction of the level-below signal from `state`. Pure. */
  predict(state: T): T;
  /** Mismatch between `prediction` and the level-below `signal`. */
  computeError(prediction: T, signal: T): T;
  /**
   * Revise the state. `errorBelow` is the error on this layer's prediction;
   * `errorAbove` the error on the prediction the layer above made of this
   * layer's state, absent for the top layer. The layer weights both by
   * `precision`.
   */
  update(errorBelow: T, errorAbove: T | undefined, precision: number): void;
  /** Current state. */
  state(): T;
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

/** Stack of {@link PredictiveLayer}s: predictions flow top-down, errors bottom-up. */
export interface PredictiveHierarchy<T> {
  /** Bottom (closest to input) to top. */
  layers: PredictiveLayer<T>[];
  /** Run one sweep and return {@link CycleTrace.output}. */
  process(input: T): T;
  /** Run one sweep and return its {@link CycleTrace}. */
  processWithTrace(input: T): CycleTrace<T>;
  /** Run sweeps on a fixed input until {@link SettleOptions} stops them. */
  settle(input: T, options: SettleOptions<T>): SettlingTrace<T>;
  /**
   * Set the precision passed to every {@link PredictiveLayer.update}.
   * Applies from the next sweep; callable detached.
   */
  setPrecision: (g: number) => void;
  /** Starts at 1. */
  precision(): number;
}

/** Values of one sweep, indexed by layer. */
export interface CycleTrace<T> {
  /** What `layers[i]` predicts: the input for `i = 0`, else `layers[i - 1]`'s state before the sweep's updates. */
  signals: T[];
  /** `layers[i].predict(s)`, with `s` the layer's state before the sweep's updates. */
  predictions: T[];
  /** `layers[i].computeError(predictions[i], signals[i])`. */
  errors: T[];
  /** `layers[i].state()` after the sweep's updates. */
  states: T[];
  /** `layers[0].predict(states[0])`: the input prediction after the sweep. */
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
 * 1. Top-down: every layer predicts the level-below signal from its state.
 * 2. Error: every layer computes the error of its prediction against that
 *    signal.
 * 3. Bottom-up: every layer updates from the error on its own prediction,
 *    the error on the prediction of its state by the layer above, and the
 *    current precision.
 *
 * Steps 1 and 2 use the states from before the sweep; step 3 runs after all
 * errors are computed.
 */
export function createPredictiveHierarchy<T>(
  layers: PredictiveLayer<T>[],
): PredictiveHierarchy<T> {
  let precision = 1;

  function processWithTrace(input: T): CycleTrace<T> {
    const signals = layers.map((_, i) => (i === 0 ? input : layers[i - 1].state()));
    const predictions = layers.map((layer) => layer.predict(layer.state()));
    const errors = layers.map((layer, i) =>
      layer.computeError(predictions[i], signals[i]),
    );
    layers.forEach((layer, i) => layer.update(errors[i], errors[i + 1], precision));
    const states = layers.map((layer) => layer.state());
    return { signals, predictions, errors, states, output: layers[0].predict(states[0]) };
  }

  function settle(input: T, options: SettleOptions<T>): SettlingTrace<T> {
    const iterations: CycleTrace<T>[] = [];
    let converged = false;
    for (let i = 0; i < options.maxIterations && !converged; i++) {
      const trace = processWithTrace(input);
      iterations.push(trace);
      converged = options.hasConverged?.(trace.errors, i) ?? false;
    }
    return {
      iterations,
      converged,
      iterationCount: iterations.length,
      output: iterations[iterations.length - 1].output,
    };
  }

  return {
    layers,
    processWithTrace,
    settle,
    process: (input) => processWithTrace(input).output,
    setPrecision(g) {
      precision = g;
    },
    precision: () => precision,
  };
}
