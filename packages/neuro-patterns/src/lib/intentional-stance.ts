import type { SelfReport } from './heterophenomenological-observer.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * An attributed belief: what the system appears to "think", projected
 * onto it from observed behavior.
 *
 * Maps to rTPJ belief representations (Saxe & Kanwisher 2003).
 */
export interface Belief<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly confidence: number;
}

/**
 * An attributed desire: what the system appears to "want", projected
 * onto it from observed behavior.
 *
 * Maps to mPFC desire inference (Amodio & Frith 2006).
 */
export interface Desire<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly strength: number;
}

/**
 * The three Dennettian stance levels, lowest first.
 *
 * physical: predict from physical laws
 * design: predict from designed function
 * intentional: predict from attributed beliefs + desires
 *
 * Maps to stance demotion via anterior insula / dACC (Menon & Uddin 2010).
 */
export type StanceLevel = 'physical' | 'design' | 'intentional';

/**
 * A prediction tagged with the stance level that generated it.
 */
export interface StancePrediction<T> {
  readonly prediction: T;
  readonly stance: StanceLevel;
  readonly confidence: number;
}

/**
 * Read-only observation of a wrapped system: the adapter's only access
 * to it. Implementations MUST keep observe() side-effect-free.
 *
 * Maps to STS action understanding (Pelphrey et al. 2004).
 */
export interface BehaviorTap<T> {
  readonly observe: () => T;
}

/**
 * Projects beliefs from observed behavior.
 */
export interface BeliefInferenceStrategy<T> {
  infer(observation: T): Belief<T>;
}

/**
 * Projects desires from observed behavior.
 */
export interface DesireInferenceStrategy<T> {
  infer(observation: T): Desire<T>;
}

/**
 * The intentional-stance predictor: combines beliefs + desires into
 * predictions, assuming the system acts rationally given both.
 *
 * Maps to dmPFC rationality assumption (Van Overwalle 2009).
 */
export interface Rationalizer<T> {
  predict(belief: Belief<T>, desire: Desire<T>): StancePrediction<T>;
}

/**
 * A design-stance or physical-stance predictor: predicts the next
 * observation from the current one, from the system's designed function
 * or from physical law.
 */
export interface StancePredictor<T> {
  predict(observation: T): Omit<StancePrediction<T>, 'stance'>;
}

/**
 * Configuration for the Intentional Stance Adapter.
 */
export interface IntentionalStanceConfig<T> {
  readonly tap: BehaviorTap<T>;
  readonly beliefStrategy: BeliefInferenceStrategy<T>;
  readonly desireStrategy: DesireInferenceStrategy<T>;
  /** Predicts at the intentional stance. */
  readonly rationalizer: Rationalizer<T>;
  /** Predicts at the design stance. Omitted: the adapter skips that stance. */
  readonly designPredictor?: StancePredictor<T>;
  /** Predicts at the physical stance. Omitted: the adapter skips that stance. */
  readonly physicalPredictor?: StancePredictor<T>;
  readonly accuracy: (predicted: T, actual: T) => number;
  /** Windowed accuracy below which a stance demotes; also the level a higher stance must reach to promote. */
  readonly demotionThreshold: number;
  readonly windowSize: number;
}

/**
 * The result of one interpretation cycle. `prediction` comes from the
 * current stance's predictor.
 */
export interface InterpretResult<T> {
  readonly belief: Belief<T>;
  readonly desire: Desire<T>;
  readonly prediction: StancePrediction<T>;
}

/**
 * The Intentional Stance Adapter: wraps any system, attributes beliefs
 * and desires to it from observed behavior, and predicts its behavior
 * with the predictor of its current stance.
 *
 * `scorePrediction` and `lastAccuracy` report the accuracy of the
 * current stance's prediction.
 */
export interface IntentionalStanceAdapter<T> {
  interpret(): InterpretResult<T>;
  scorePrediction(actual: T): number;
  currentStance(): StanceLevel;
  lastAccuracy(): number;
}

// ---------------------------------------------------------------------------
// Belief inference strategies
// ---------------------------------------------------------------------------

/**
 * Simplest belief: the most recent observation is the belief, with
 * confidence 1.
 *
 * @param clock - Source of `inferredAt`. Default: `Date.now`.
 */
export function latestOutputBelief<T>(
  clock: () => number = Date.now
): BeliefInferenceStrategy<T> {
  return {
    infer(observation: T): Belief<T> {
      return {
        content: observation,
        inferredAt: clock(),
        confidence: 1,
      };
    },
  };
}

/**
 * Windowed average belief: maintains a sliding window of observations
 * and returns the average as the belief content.
 *
 * Confidence increases as observations fill the window.
 *
 * @param clock - Source of `inferredAt`. Default: `Date.now`.
 */
export function trendBelief<T>(
  windowSize: number,
  average: (values: T[]) => T,
  clock: () => number = Date.now
): BeliefInferenceStrategy<T> {
  const window: T[] = [];

  return {
    infer(observation: T): Belief<T> {
      window.push(observation);
      if (window.length > windowSize) {
        window.shift();
      }

      return {
        content: average(window),
        inferredAt: clock(),
        confidence: Math.min(window.length / windowSize, 1),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Desire inference strategies
// ---------------------------------------------------------------------------

/**
 * Infers desire from the direction of change between numeric
 * observations.
 *
 * Projects continuation: the desired value is the observation moved one
 * more step in its current direction. The first observation yields
 * itself with strength 0.
 *
 * @param direction - Computes the signed step from (current, previous)
 * @param threshold - Minimum magnitude for a non-zero desire strength
 * @param clock - Source of `inferredAt`. Default: `Date.now`.
 */
export function directionalDesire(
  direction: (curr: number, prev: number) => number,
  threshold = 0,
  clock: () => number = Date.now
): DesireInferenceStrategy<number> {
  let previous: number | undefined;

  return {
    infer(observation: number): Desire<number> {
      if (previous === undefined) {
        previous = observation;
        return {
          content: observation,
          inferredAt: clock(),
          strength: 0,
        };
      }

      const dir = direction(observation, previous);
      previous = observation;

      const magnitude = Math.abs(dir);
      const active = magnitude >= threshold;

      return {
        content: observation + dir,
        inferredAt: clock(),
        strength: active ? Math.min(magnitude / Math.max(threshold, 1), 1) : 0,
      };
    },
  };
}

/**
 * Infers desire to minimize error. Larger errors produce stronger desires.
 *
 * @param extractError - Extracts error magnitude from observation
 * @param clock - Source of `inferredAt`. Default: `Date.now`.
 */
export function errorMinimizationDesire<T>(
  extractError: (observation: T) => number,
  clock: () => number = Date.now
): DesireInferenceStrategy<T> {
  return {
    infer(observation: T): Desire<T> {
      const error = extractError(observation);

      return {
        content: observation,
        inferredAt: clock(),
        strength: error / (1 + error),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Rationalizer
// ---------------------------------------------------------------------------

/**
 * Linear interpolation rationalizer: predicts that the system will
 * move from its believed state toward its desired state by `step`.
 *
 * @param interpolate - (belief, desire, step) → predicted state
 * @param step - How far toward the desire the system is predicted to move
 */
export function linearRationalizer<T>(
  interpolate: (belief: T, desire: T, step: number) => T,
  step: number
): Rationalizer<T> {
  return {
    predict(belief: Belief<T>, desire: Desire<T>): StancePrediction<T> {
      return {
        prediction: interpolate(belief.content, desire.content, step),
        stance: 'intentional',
        confidence: Math.min(belief.confidence, desire.strength),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Adapter factory
// ---------------------------------------------------------------------------

/**
 * Create an Intentional Stance Adapter.
 *
 * Each cycle the adapter reads the BehaviorTap, attributes a belief and
 * a desire, and predicts with the predictor of its current stance: the
 * rationalizer (intentional), `designPredictor` (design) or
 * `physicalPredictor` (physical). The prediction carries that stance.
 *
 * The adapter starts at the intentional stance and moves one stance at
 * a time among those with a predictor. A stance without a predictor is
 * skipped; demotion stops at the lowest supplied one.
 *
 * - Demotion: the current stance's accuracy, averaged over a full
 *   window, falls below `demotionThreshold`.
 * - Promotion: while demoted, the adapter also scores the next higher
 *   stance's predictor each cycle and promotes when that accuracy,
 *   averaged over a full window, reaches `demotionThreshold`. Promotion
 *   takes precedence over demotion.
 *
 * Every stance change empties both windows.
 *
 * Maps to the mentalizing network: rTPJ (beliefs), mPFC (desires),
 * dmPFC (rationality), anterior insula/dACC (demotion).
 */
export function createIntentionalStanceAdapter<T>(
  config: IntentionalStanceConfig<T>
): IntentionalStanceAdapter<T> {
  const { rationalizer, designPredictor, physicalPredictor } = config;

  // Supplied stances, lowest first.
  const hierarchy: {
    readonly stance: StanceLevel;
    readonly predict: (
      observation: T,
      belief: Belief<T>,
      desire: Desire<T>
    ) => Omit<StancePrediction<T>, 'stance'>;
  }[] = [];
  if (physicalPredictor) {
    hierarchy.push({
      stance: 'physical',
      predict: (observation) => physicalPredictor.predict(observation),
    });
  }
  if (designPredictor) {
    hierarchy.push({
      stance: 'design',
      predict: (observation) => designPredictor.predict(observation),
    });
  }
  hierarchy.push({
    stance: 'intentional',
    predict: (_observation, belief, desire) =>
      rationalizer.predict(belief, desire),
  });

  let level = hierarchy.length - 1;
  let lastPrediction: T | undefined;
  let higherPrediction: T | undefined;
  let currentAccuracy = 1;
  const accuracyWindow: number[] = [];
  const higherAccuracyWindow: number[] = [];

  function record(window: number[], score: number): void {
    window.push(score);
    if (window.length > config.windowSize) {
      window.shift();
    }
  }

  /** Average of a full window; undefined until the window fills. */
  function windowAverage(window: number[]): number | undefined {
    if (window.length < config.windowSize) return undefined;
    return window.reduce((a, b) => a + b, 0) / window.length;
  }

  function moveTo(next: number): void {
    level = next;
    higherPrediction = undefined;
    accuracyWindow.length = 0;
    higherAccuracyWindow.length = 0;
  }

  function updateStance(): void {
    const higher = windowAverage(higherAccuracyWindow);
    const current = windowAverage(accuracyWindow);

    if (higher !== undefined && higher >= config.demotionThreshold) {
      moveTo(level + 1);
    } else if (
      current !== undefined &&
      current < config.demotionThreshold &&
      level > 0
    ) {
      moveTo(level - 1);
    }
  }

  return {
    interpret(): InterpretResult<T> {
      const observation = config.tap.observe();
      const belief = config.beliefStrategy.infer(observation);
      const desire = config.desireStrategy.infer(observation);

      const predictAt = (index: number): StancePrediction<T> => {
        const { stance, predict } = hierarchy[index];
        const { prediction, confidence } = predict(observation, belief, desire);
        return { prediction, stance, confidence };
      };

      const prediction = predictAt(level);
      lastPrediction = prediction.prediction;
      higherPrediction =
        level + 1 < hierarchy.length
          ? predictAt(level + 1).prediction
          : undefined;

      return { belief, desire, prediction };
    },

    scorePrediction(actual: T): number {
      if (lastPrediction === undefined) return 0;

      const score = config.accuracy(lastPrediction, actual);
      currentAccuracy = score;
      record(accuracyWindow, score);

      if (higherPrediction !== undefined) {
        record(higherAccuracyWindow, config.accuracy(higherPrediction, actual));
      }

      updateStance();
      return score;
    },

    currentStance(): StanceLevel {
      return hierarchy[level].stance;
    },

    lastAccuracy(): number {
      return currentAccuracy;
    },
  };
}

// ---------------------------------------------------------------------------
// Composition bridges
// ---------------------------------------------------------------------------

/**
 * Expose the adapter's prediction accuracy as a SelfReport for Observer.
 *
 * Maps to ACCg social prediction error (Apps et al. 2016):
 * the adapter reports its own accuracy, Observer detects divergences.
 *
 * @param clock - Source of `timestamp`. Default: `Date.now`.
 */
export function stanceAsSelfReport<T>(
  adapter: IntentionalStanceAdapter<T>,
  clock: () => number = Date.now
): SelfReport<number> {
  return {
    content: adapter.lastAccuracy(),
    source: 'intentional-stance-adapter',
    timestamp: clock(),
    confidence: adapter.lastAccuracy(),
  };
}
