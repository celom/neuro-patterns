import type { SelfReport } from './heterophenomenological-observer.js';

/** Belief attributed to the observed system; `confidence` in [0, 1]. */
export interface Belief<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly confidence: number;
}

/** Desire attributed to the observed system; `strength` in [0, 1]. */
export interface Desire<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly strength: number;
}

/**
 * Prediction strategies, lowest first: `physical` (physical law), `design`
 * (designed function), `intentional` (attributed beliefs and desires).
 */
export type StanceLevel = 'physical' | 'design' | 'intentional';

/** Prediction tagged with the stance that produced it. */
export interface StancePrediction<T> {
  readonly prediction: T;
  readonly stance: StanceLevel;
  readonly confidence: number;
}

/** The adapter's only access to the wrapped system. `observe` must have no side effects. */
export interface BehaviorTap<T> {
  readonly observe: () => T;
}

/** Attributes a belief from an observation. */
export interface BeliefInferenceStrategy<T> {
  infer(observation: T): Belief<T>;
}

/** Attributes a desire from an observation. */
export interface DesireInferenceStrategy<T> {
  infer(observation: T): Desire<T>;
}

/** Intentional-stance predictor: what a rational agent with this belief and desire does next. */
export interface Rationalizer<T> {
  predict(belief: Belief<T>, desire: Desire<T>): StancePrediction<T>;
}

/** Design- or physical-stance predictor: the next observation from the current one. */
export interface StancePredictor<T> {
  predict(observation: T): Omit<StancePrediction<T>, 'stance'>;
}

/** {@link createIntentionalStanceAdapter} configuration. */
export interface IntentionalStanceConfig<T> {
  readonly tap: BehaviorTap<T>;
  readonly beliefStrategy: BeliefInferenceStrategy<T>;
  readonly desireStrategy: DesireInferenceStrategy<T>;
  readonly rationalizer: Rationalizer<T>;
  /** Omitted: the design stance is skipped. */
  readonly designPredictor?: StancePredictor<T>;
  /** Omitted: the physical stance is skipped. */
  readonly physicalPredictor?: StancePredictor<T>;
  /** Score of a prediction against the actual behavior; higher is better. */
  readonly accuracy: (predicted: T, actual: T) => number;
  /** A full-window average below it demotes; the next higher stance's average reaching it promotes. */
  readonly demotionThreshold: number;
  /** Scores per accuracy window. Stance changes wait for a full window. */
  readonly windowSize: number;
}

/** One cycle's attributions and the current stance's prediction. */
export interface InterpretResult<T> {
  readonly belief: Belief<T>;
  readonly desire: Desire<T>;
  readonly prediction: StancePrediction<T>;
}

/** Attributes beliefs and desires to a wrapped system and predicts its behavior at the current stance. */
export interface IntentionalStanceAdapter<T> {
  /** Observe once, attribute a belief and a desire, and predict at the current stance. */
  interpret(): InterpretResult<T>;
  /**
   * Score the last prediction against `actual`, record it, and update the
   * stance. Returns the score; 0 before the first `interpret`.
   */
  scorePrediction(actual: T): number;
  currentStance(): StanceLevel;
  /** The last score; 1 until a prediction is scored. */
  lastAccuracy(): number;
}

/** Belief: the latest observation, confidence 1. `clock` stamps `inferredAt`. */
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
 * Belief: `average` of the last `windowSize` observations; confidence is the
 * filled fraction of the window. `clock` stamps `inferredAt`.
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

/**
 * Desire: the observation moved one more step, `observation +
 * direction(curr, prev)`. Strength is `|step| / max(threshold, 1)` capped at
 * 1; 0 below `threshold`. The first observation yields itself with strength
 * 0. `clock` stamps `inferredAt`.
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
 * Desire to minimize error: content is the observation, strength `e / (1 + e)`
 * for `e = extractError(observation)`. `clock` stamps `inferredAt`.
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

/**
 * Predict `interpolate(belief, desire, step)`, with confidence the lower of
 * belief confidence and desire strength.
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

/**
 * Create an {@link IntentionalStanceAdapter}. It starts at the intentional
 * stance and moves one step at a time through the supplied stances:
 *
 * - Demote when the current stance's full-window average falls below
 *   `demotionThreshold`; stop at the lowest supplied stance.
 * - While demoted, also score the next higher stance; promote when its
 *   full-window average reaches `demotionThreshold`. Promotion wins over
 *   demotion.
 *
 * Every stance change empties both windows.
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

  /** Average of a full window; `undefined` until it fills. */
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

/**
 * {@link SelfReport} for the observer, with the adapter's `lastAccuracy()` as
 * both content and confidence. `clock` stamps `timestamp`.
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
