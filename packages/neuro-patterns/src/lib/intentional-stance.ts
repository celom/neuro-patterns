import type { NeuralPattern } from './neural-pattern.js';
import type { SelfReport } from './heterophenomenological-observer.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * An attributed belief — what the system appears to "think."
 *
 * NOT ontologically real. Projected onto the system by the adapter
 * based on observable behavior. Epistemology, not ontology.
 *
 * Maps to rTPJ belief representations (Saxe & Kanwisher 2003).
 */
export interface Belief<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly confidence: number;
}

/**
 * An attributed desire — what the system appears to "want."
 *
 * NOT ontologically real. Projected from behavioral trends.
 *
 * Maps to mPFC desire inference (Amodio & Frith 2006).
 */
export interface Desire<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly strength: number;
}

/**
 * The three Dennettian stance levels, ordered by sophistication.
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
 * Read-only observation of a wrapped system.
 *
 * ANTI-CARTESIAN INVARIANT: the adapter has NO side effects
 * on the wrapped system. BehaviorTap is the enforcement point.
 * Remove the adapter, behavior is unchanged.
 *
 * ARCHITECTURAL GUARANTEE: the read-only constraint is enforced
 * at the interface level (no mutative methods exposed), not at
 * the runtime level. TypeScript's type system cannot enforce
 * referential transparency — nothing prevents a careless
 * implementer from closing over a mutable reference inside
 * observe() and producing side effects. This is a social
 * contract backed by type discipline, not a mechanical barrier.
 * Implementations MUST ensure observe() is side-effect-free.
 *
 * Maps to STS action understanding (Pelphrey et al. 2004).
 */
export interface BehaviorTap<T> {
  readonly observe: () => T;
}

/**
 * Projects beliefs from observed behavior.
 * Mechanical process — no comprehension of content.
 */
export interface BeliefInferenceStrategy<T> {
  infer(observation: T): Belief<T>;
}

/**
 * Projects desires from observed behavior.
 * Mechanical process — no comprehension of content.
 */
export interface DesireInferenceStrategy<T> {
  infer(observation: T): Desire<T>;
}

/**
 * Combines beliefs + desires into predictions.
 * Embodies the rationality assumption: the system is assumed
 * to act rationally given its attributed beliefs and desires.
 *
 * Maps to dmPFC rationality assumption (Van Overwalle 2009).
 */
export interface Rationalizer<T> {
  predict(belief: Belief<T>, desire: Desire<T>): StancePrediction<T>;
}

/**
 * Configuration for the Intentional Stance Adapter.
 */
export interface IntentionalStanceConfig<T> {
  readonly tap: BehaviorTap<T>;
  readonly beliefStrategy: BeliefInferenceStrategy<T>;
  readonly desireStrategy: DesireInferenceStrategy<T>;
  readonly rationalizer: Rationalizer<T>;
  readonly accuracy: (predicted: T, actual: T) => number;
  readonly demotionThreshold: number;
  readonly windowSize: number;
}

/**
 * The result of one interpretation cycle.
 */
export interface InterpretResult<T> {
  readonly belief: Belief<T>;
  readonly desire: Desire<T>;
  readonly prediction: StancePrediction<T>;
}

/**
 * The Intentional Stance Adapter — wraps any system and attributes
 * beliefs, desires, and intentions to it from observed behavior.
 *
 * ANTI-CARTESIAN: purely observational, NO side effects on wrapped system.
 */
export interface IntentionalStanceAdapter<T> {
  interpret(): InterpretResult<T>;
  scorePrediction(actual: T): number;
  currentStance(): StanceLevel;
  lastAccuracy(): number;
}

// ---------------------------------------------------------------------------
// Stance hierarchy
// ---------------------------------------------------------------------------

const STANCE_ORDER: readonly StanceLevel[] = [
  'physical',
  'design',
  'intentional',
];

function stanceIndex(level: StanceLevel): number {
  return STANCE_ORDER.indexOf(level);
}

// ---------------------------------------------------------------------------
// Belief inference strategies
// ---------------------------------------------------------------------------

/**
 * Simplest belief: the most recent observation IS the belief.
 * Confidence is always 1 (single observation, no uncertainty).
 */
export function latestOutputBelief<T>(): BeliefInferenceStrategy<T> {
  return {
    infer(observation: T): Belief<T> {
      return {
        content: observation,
        inferredAt: Date.now(),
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
 */
export function trendBelief<T>(
  windowSize: number,
  average: (values: T[]) => T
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
        inferredAt: Date.now(),
        confidence: Math.min(window.length / windowSize, 1),
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Desire inference strategies
// ---------------------------------------------------------------------------

/**
 * Infers desire from the direction of change between observations.
 *
 * Projects continuation: if the system is heading in direction d,
 * the attributed desire is to continue in that direction.
 *
 * @param direction - Computes scalar direction from (current, previous)
 * @param threshold - Minimum magnitude for a non-zero desire strength
 */
export function directionalDesire<T>(
  direction: (curr: T, prev: T) => number,
  threshold = 0
): DesireInferenceStrategy<T> {
  let previous: T | undefined;

  return {
    infer(observation: T): Desire<T> {
      if (previous === undefined) {
        previous = observation;
        return {
          content: observation,
          inferredAt: Date.now(),
          strength: 0,
        };
      }

      const dir = direction(observation, previous);
      previous = observation;

      const magnitude = Math.abs(dir);
      const active = magnitude >= threshold;

      return {
        content: (observation as number) + dir as unknown as T,
        inferredAt: Date.now(),
        strength: active ? Math.min(magnitude / Math.max(threshold, 1), 1) : 0,
      };
    },
  };
}

/**
 * Infers desire to minimize error. Larger errors produce stronger desires.
 *
 * @param extractError - Extracts error magnitude from observation
 */
export function errorMinimizationDesire<T>(
  extractError: (observation: T) => number
): DesireInferenceStrategy<T> {
  return {
    infer(observation: T): Desire<T> {
      const error = extractError(observation);

      return {
        content: observation,
        inferredAt: Date.now(),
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
 * The adapter is purely observational: it reads from the BehaviorTap,
 * attributes beliefs and desires, makes predictions, and tracks accuracy.
 * It NEVER writes back to the wrapped system.
 *
 * Stance demotion is mechanical: when prediction accuracy over the
 * sliding window drops below the threshold, stance demotes one level.
 * When accuracy exceeds the threshold, stance promotes one level.
 *
 * Maps to the mentalizing network: rTPJ (beliefs), mPFC (desires),
 * dmPFC (rationality), anterior insula/dACC (demotion).
 */
export function createIntentionalStanceAdapter<T>(
  config: IntentionalStanceConfig<T>
): IntentionalStanceAdapter<T> {
  let stance: StanceLevel = 'intentional';
  let lastPrediction: T | undefined;
  let currentAccuracy = 1;
  const accuracyWindow: number[] = [];

  function updateStance(): void {
    if (accuracyWindow.length < config.windowSize) return;

    const windowAvg =
      accuracyWindow.reduce((a, b) => a + b, 0) / accuracyWindow.length;

    const idx = stanceIndex(stance);
    if (windowAvg < config.demotionThreshold && idx > 0) {
      stance = STANCE_ORDER[idx - 1];
      accuracyWindow.length = 0; // reset window after stance change
    } else if (windowAvg >= config.demotionThreshold && idx < STANCE_ORDER.length - 1) {
      stance = STANCE_ORDER[idx + 1];
      accuracyWindow.length = 0;
    }
  }

  return {
    interpret(): InterpretResult<T> {
      const observation = config.tap.observe();
      const belief = config.beliefStrategy.infer(observation);
      const desire = config.desireStrategy.infer(observation);
      const prediction = config.rationalizer.predict(belief, desire);

      lastPrediction = prediction.prediction;

      return { belief, desire, prediction };
    },

    scorePrediction(actual: T): number {
      if (lastPrediction === undefined) return 0;

      const score = config.accuracy(lastPrediction, actual);
      currentAccuracy = score;

      accuracyWindow.push(score);
      if (accuracyWindow.length > config.windowSize) {
        accuracyWindow.shift();
      }

      updateStance();
      return score;
    },

    currentStance(): StanceLevel {
      return stance;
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
 */
export function stanceAsSelfReport<T>(
  adapter: IntentionalStanceAdapter<T>
): SelfReport<number> {
  return {
    content: adapter.lastAccuracy(),
    source: 'intentional-stance-adapter',
    timestamp: Date.now(),
    confidence: adapter.lastAccuracy(),
  };
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type IntentionalStanceParticipants =
  | 'tap'
  | 'beliefStrategy'
  | 'desireStrategy'
  | 'rationalizer'
  | 'adapter'
  | 'stanceLevel';

export const INTENTIONAL_STANCE_ADAPTER: NeuralPattern<IntentionalStanceParticipants> =
  {
    name: 'Intentional Stance Adapter',

    intent:
      'Wrap any subsystem and attribute beliefs, desires, and intentions to it from observed behavior, enabling prediction via the rationality assumption while mechanically demoting to simpler stances when predictions fail.',

    motivation:
      "Dennett's intentional stance is a predictive strategy, not an ontological claim. Beliefs and desires are PROJECTED onto systems by interpreters, not discovered within them. This pattern provides a uniform belief-desire-act interface for any subsystem: observe behavior, attribute mental states, predict next actions, and gracefully demote when the intentional stance fails to predict. The adapter is epistemology, not ontology.",

    participants: {
      tap: {
        name: 'BehaviorTap',
        role: 'Read-only observation point for the wrapped system. The anti-Cartesian enforcement point: no mutative methods, no side effects on the wrapped system.',
      },
      beliefStrategy: {
        name: 'BeliefInferenceStrategy',
        role: "Projects beliefs from observable behavior. Mechanical process — maps to rTPJ's selective activation for mental state representations (Saxe & Kanwisher 2003).",
      },
      desireStrategy: {
        name: 'DesireInferenceStrategy',
        role: "Projects desires from behavioral trends. Maps to mPFC desire inference — ventral for self-relevant, dorsal for dissimilar others (Amodio & Frith 2006).",
      },
      rationalizer: {
        name: 'Rationalizer',
        role: "Combines beliefs + desires into predictions via the rationality assumption. Maps to dmPFC (Van Overwalle 2009). The system is ASSUMED to act rationally — this is load-bearing, not optional.",
      },
      adapter: {
        name: 'IntentionalStanceAdapter',
        role: 'Orchestrates the observe-infer-predict cycle. Tracks accuracy, manages stance level, bridges to Observer. Purely observational — removing it leaves system behavior unchanged.',
      },
      stanceLevel: {
        name: 'StanceLevel',
        role: "Dennett's three levels (physical, design, intentional). Mechanical demotion when accuracy drops. Maps to anterior insula / dACC salience network (Menon & Uddin 2010).",
      },
    },

    collaborations: [
      {
        between: ['adapter', 'tap'],
        description:
          'Adapter reads behavior from tap. Read-only: tap exposes observe() with no mutative methods.',
      },
      {
        between: ['adapter', 'beliefStrategy'],
        description:
          'Adapter passes observation to belief strategy, receives attributed belief.',
      },
      {
        between: ['adapter', 'desireStrategy'],
        description:
          'Adapter passes observation to desire strategy, receives attributed desire.',
      },
      {
        between: ['adapter', 'rationalizer'],
        description:
          'Adapter passes belief + desire to rationalizer, receives stance prediction.',
      },
      {
        between: ['adapter', 'stanceLevel'],
        description:
          'Adapter mechanically adjusts stance level based on prediction accuracy over sliding window.',
      },
    ],

    consequences: {
      benefits: [
        'Provides a uniform belief-desire-act interface for ANY subsystem — wraps Pandemonium, Predictive Loop, Narrative Self, or external systems.',
        'Graceful degradation: when intentional stance fails, mechanical demotion to design or physical stance preserves predictive utility.',
        'Anti-Cartesian: purely observational, no side effects on wrapped system. Remove adapter, behavior is unchanged.',
        'Composes with Observer for attribution error detection, with Counterfactual Engine for hypothetical intention reasoning.',
        'Substrate independent: works identically on live behavior or simulated (counterfactual) behavior.',
      ],
      liabilities: [
        'CARTESIAN GRAVITY WELL: attributed beliefs can be mistaken for ontologically real beliefs. Map ≠ territory.',
        'STANCE ABSOLUTIST: without demotion mechanism, intentional stance is applied even when it fails to predict.',
        'MIND READER: reading internal state instead of inferring from behavior collapses the map/territory distinction.',
        'OVER-MENTALIZER: wrapping simple systems that do not benefit from intentional interpretation wastes resources.',
        'BELIEF REIFIER: persisting beliefs beyond their behavioral evidence produces stale attributions.',
        'STANCE-DEPENDENT CONTROLLER: if adapter predictions feed back as system inputs, the adapter becomes part of the causal chain rather than an interpretive overlay.',
        'ARCHITECTURAL GUARANTEE LIMIT: the BehaviorTap read-only constraint is enforced at the type level (no mutative methods), not at the runtime level. TypeScript cannot enforce referential transparency — implementers must ensure observe() produces no side effects. The anti-Cartesian invariant is a social contract backed by type discipline, not a mechanical barrier.',
      ],
    },

    knownUses: [
      {
        model: "Dennett's Intentional Stance (1987)",
        description:
          'The foundational framework: predict system behavior by attributing beliefs and desires, assuming rationality.',
      },
      {
        model: 'Theory of Mind in Social Neuroscience (Saxe & Kanwisher 2003)',
        description:
          'rTPJ and mPFC compute attributed mental states from observed behavior — the neural implementation of the intentional stance.',
      },
      {
        model: 'BDI Agent Architecture (Bratman 1987; Rao & Georgeff 1995)',
        description:
          'Belief-Desire-Intention architecture for autonomous agents. Unlike this pattern, BDI treats beliefs as internal state rather than attributed projections.',
      },
      {
        model: 'Multi-Agent Modeling (Gmytrasiewicz & Doshi 2005)',
        description:
          'Interactive POMDPs model other agents by attributing beliefs and goals — the intentional stance as a computational framework.',
      },
      {
        model: 'Counterfactual Mentalizing (Buckner & Carroll 2007)',
        description:
          'TPJ + hippocampus generate hypothetical mental states for agents in imagined scenarios — the intentional stance applied to counterfactual behavior.',
      },
    ],

    relatedPatterns: [
      'Predictive Loop',
      'Pandemonium Engine',
      'Global Workspace Broadcast',
      'Memory Consolidation Loop',
      'Heterophenomenological Observer',
      'Adaptive Repertoire',
      'Neuromodulatory Dial',
      'Narrative Self Aggregator',
      'Repertoire of Counterfactuals',
    ],
  };
