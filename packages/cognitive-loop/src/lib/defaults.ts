// ---------------------------------------------------------------------------
// No-op defaults for optional patterns
// ---------------------------------------------------------------------------
//
// When a pattern is omitted from the topology, its slot is filled with
// a pass-through default so the tick engine doesn't need null-checks.
//
// Each default implements the minimum contract: it accepts inputs and
// produces neutral outputs. No state, no side effects.

import type {
  AfferentTransducer,
  AppraisalSignals,
  ConsolidationLoop,
  ConsolidationTarget,
  CounterfactualEngine,
  CounterfactualOutcome,
  CrossCheckResult,
  CycleTrace,
  DialController,
  ExperienceBuffer,
  IntentionalStanceAdapter,
  InterpretResult,
  ModulatorChannel,
  ModulatorState,
  NarrativeSelf,
  NarrativeState,
  Observer,
  Pandemonium,
  PredictiveHierarchy,
  Repertoire,
  RepertoireMember,
} from '@celom/neuro-patterns';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function noopModulatorState(): ModulatorState {
  return {
    tonic: 0.5,
    phasic: 0,
    get effective() {
      return 0.5;
    },
  };
}

const CHANNELS: ModulatorChannel[] = [
  'dopamine',
  'norepinephrine',
  'acetylcholine',
  'serotonin',
];

// ---------------------------------------------------------------------------
// Per-pattern defaults
// ---------------------------------------------------------------------------

export function noopTransducer<T>(): AfferentTransducer<T> {
  return {
    transduce(): AppraisalSignals {
      return {
        drives: [],
        salience: 0.5,
        demonModifiers: {},
        appraisalErrors: [],
      };
    },
    get lastDrafts() {
      return [];
    },
  };
}

export function noopPredictiveHierarchy<T>(): PredictiveHierarchy<T> {
  return {
    layers: [],
    process(input: T): T {
      return input;
    },
    processWithTrace(input: T) {
      return {
        signals: [],
        predictions: [],
        errors: [],
        states: [],
        output: input,
      };
    },
    settle(input: T) {
      return {
        iterations: [
          {
            signals: [],
            predictions: [],
            errors: [],
            states: [],
            output: input,
          },
        ],
        converged: true,
        iterationCount: 1,
        output: input,
      };
    },
    setPrecision() {
      /* no-op */
    },
    precision() {
      return 1;
    },
  };
}

export function noopPandemonium<T>(): Pandemonium<T, T> {
  return {
    compete(input: T) {
      return [{ output: input, strength: 1 }];
    },
    competeWithTrace(input: T) {
      const bid = { output: input, strength: 1 };
      return {
        rawBids: [bid],
        selected: [bid],
        suppressed: [],
      };
    },
  };
}

export function noopDialController(): DialController {
  const state = {} as Record<ModulatorChannel, ModulatorState>;
  for (const ch of CHANNELS) {
    state[ch] = noopModulatorState();
  }
  return {
    get state() {
      return state;
    },
    drive() {
      /* no-op */
    },
    tick() {
      /* no-op */
    },
    registerGain() {
      /* no-op */
    },
  };
}

export function noopObserver<T>(): Observer<T> {
  return {
    collectReport() {
      /* no-op */
    },
    collectObservation() {
      /* no-op */
    },
    detectDivergences() {
      return [];
    },
    registerModulationTarget() {
      /* no-op */
    },
    observe() {
      return [];
    },
    reports() {
      return [];
    },
    observations() {
      return [];
    },
  };
}

export function noopNarrativeSelf<T>(): NarrativeSelf<T> {
  const emptyState: NarrativeState<T> = {
    trajectory: [],
    totalSalience: 0,
    coherence: 1,
    reconstructedAt: 0,
  };
  return {
    reconstruct() {
      return emptyState;
    },
    get currentState() {
      return emptyState;
    },
    get strategy() {
      return {
        compose(episodes: never[]) {
          return episodes;
        },
      };
    },
  };
}

export function noopConsolidationLoop<T>(): ConsolidationLoop<T> {
  const buffer: ExperienceBuffer<T> = {
    encode() {
      /* no-op */
    },
    get size() {
      return 0;
    },
    get capacity() {
      return 0;
    },
    traces() {
      return [];
    },
  };
  const target: ConsolidationTarget<T> = {
    consolidate() {
      /* no-op */
    },
  };
  return {
    get buffer() {
      return buffer;
    },
    get target() {
      return target;
    },
    cycle() {
      /* no-op */
    },
  };
}

export function noopCounterfactualEngine<T>(): CounterfactualEngine<T> {
  return {
    evaluate(): CounterfactualOutcome<T>[] {
      return [];
    },
  };
}

/**
 * Default `CognitiveTopology.selectActualState`: the bottom layer's
 * state after the sweep, or the percept when the hierarchy has no layers.
 * Fits a simulator built with `predictiveLayerAsSimulator(layers[0])`.
 */
export function bottomLayerState<T>(trace: CycleTrace<T>, percept: T): T {
  return trace.states.length > 0 ? trace.states[0] : percept;
}

export function noopIntentionalStance<T>(): IntentionalStanceAdapter<T> {
  return {
    interpret(): InterpretResult<T> {
      return {
        belief: { content: undefined as T, inferredAt: 0, confidence: 0 },
        desire: { content: undefined as T, inferredAt: 0, strength: 0 },
        prediction: {
          prediction: undefined as T,
          stance: 'physical',
          confidence: 0,
        },
      };
    },
    scorePrediction() {
      return 0;
    },
    currentStance() {
      return 'physical' as const;
    },
    lastAccuracy() {
      return 0;
    },
  };
}

export function noopRepertoire<T>(): Repertoire<T, T> {
  return {
    get members(): readonly RepertoireMember<T, T>[] {
      return [];
    },
    weights: new Map<string, number>(),
    learningRate: 1,
    setLearningRate() {
      /* no-op */
    },
    crossCheck(input: T): CrossCheckResult<T> {
      return { output: input, disagreement: 0, contributors: 0 };
    },
  };
}
