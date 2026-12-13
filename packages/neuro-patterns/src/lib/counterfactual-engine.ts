import type { PredictiveLayer } from './predictive-loop.js';
import { toSomaticMarker, type Trace } from './memory-consolidation.js';
import type { Episode } from './narrative-self.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * A state-independent transformation representing Pearl's do-operator.
 *
 * LOAD-BEARING: without intervention, counterfactual = prediction.
 * The intervention is a pure transformation — it does NOT store the
 * actual state it will be applied to. This is the do-operator formalism:
 * interventions are state-independent.
 *
 * Maps to hippocampal recombination of stored spatial fragments
 * into novel configurations (Dragoi & Tonegawa 2011).
 */
export interface Intervention<T> {
  readonly variable: string;
  apply(actual: T): T;
}

/**
 * A pairing of actual state with a hypothetical alternative.
 *
 * LOAD-BEARING: actual + hypothetical together enable contrastive
 * evaluation. Without the actual baseline, counterfactual value
 * cannot be assessed.
 *
 * Maps to OFC counterfactual prediction error: value of best
 * alternative minus actual (Coricelli et al. 2005).
 */
export interface Scenario<T> {
  readonly actual: T;
  readonly interventions: readonly Intervention<T>[];
  readonly hypothetical: T;
  readonly source: string;
}

/**
 * Runs predictions in decoupled mode — predict() without update().
 *
 * This IS the decoupling that distinguishes counterfactual reasoning
 * from coupled sensory-motor prediction. Calling update() would
 * contaminate the world model with imagined outcomes.
 *
 * Maps to hippocampal preplay: novel sequences generated using
 * place cell maps without modifying those maps (Dragoi & Tonegawa 2011).
 */
export interface DecoupledSimulator<T> {
  simulate(hypothetical: T): T;
}

/**
 * Mechanically produces scenarios from actual state and context.
 *
 * ANTI-CARTESIAN: generators are mechanical processes, not intelligent
 * agents choosing "interesting" counterfactuals. They operate on
 * structural properties (error magnitudes, episode boundaries,
 * random perturbation) not semantic content.
 */
export interface ScenarioGenerator<T> {
  generate(actual: T, context: GenerationContext<T>): Scenario<T>[];
}

/**
 * Ranks counterfactual outcomes by their contrastive value.
 *
 * Analogous to DivergenceStrategy in Observer but modal
 * (hypothetical vs actual) not epistemic (report vs observation).
 *
 * Maps to OFC outcome evaluation (Wallis 2007). OFC lesions
 * can describe counterfactuals but cannot assign affective value
 * (Camille et al. 2004).
 */
export interface ContrastiveEvaluator<T> {
  contrast(simulated: T, actual: T): number;
}

/**
 * The result of evaluating one counterfactual scenario.
 *
 * contrastiveValue is LOAD-BEARING: without ranking, all
 * counterfactuals are equally (ir)relevant.
 */
export interface CounterfactualOutcome<T> {
  readonly scenario: Scenario<T>;
  readonly simulatedOutcome: T;
  readonly actualOutcome: T;
  readonly contrastiveValue: number;
}

/**
 * Structured bridge to composed patterns without generators
 * knowing about them. Assembly is a pure function of
 * Observer divergences, NarrativeSelf trajectory, Dial DA level.
 *
 * Maps to the convergence of multiple neural signals at
 * hippocampal-PFC interface (Daw et al. 2005).
 */
export interface GenerationContext<T> {
  /** Prediction-error magnitudes. Read by {@link errorDrivenGenerator}. */
  readonly recentErrors: readonly number[];
  /** Observer divergence magnitudes. Read by {@link divergenceDrivenGenerator}. */
  readonly recentDivergences: readonly number[];
  /** Read by {@link narrativeBranchGenerator}. */
  readonly narrativeEpisodes: readonly Episode<T>[];
  /** Read by {@link stochasticGenerator}. */
  readonly explorationBreadth: number;
}

/**
 * Configuration for the counterfactual engine.
 *
 * maxScenarios bounds the outcomes evaluate() returns: every generated
 * scenario is simulated and ranked, then the top maxScenarios are handed
 * downstream. Maps to working memory capacity constraint ~3-5 (Cowan 2001).
 *
 * Simulation work per evaluate() is bounded by the generators: `topK` on
 * {@link errorDrivenGenerator} and {@link divergenceDrivenGenerator},
 * `count` on {@link stochasticGenerator}, and the episode count for
 * {@link narrativeBranchGenerator}. These bounds guard against the
 * Armchair Philosopher anti-pattern (endless simulation without acting).
 */
export interface CounterfactualEngineConfig<T> {
  readonly simulator: DecoupledSimulator<T>;
  readonly generators: readonly ScenarioGenerator<T>[];
  readonly evaluator: ContrastiveEvaluator<T>;
  readonly maxScenarios: number;
}

/**
 * Holds no state between evaluate() calls. With deterministic generators
 * and a deterministic simulator, the same inputs give the same outputs.
 * History belongs to Memory Consolidation.
 */
export interface CounterfactualEngine<T> {
  evaluate(actual: T, context: GenerationContext<T>): CounterfactualOutcome<T>[];
}

// ---------------------------------------------------------------------------
// Factory: DecoupledSimulator from PredictiveLayer
// ---------------------------------------------------------------------------

/**
 * Bridge a PredictiveLayer into a DecoupledSimulator.
 *
 * THE key composition seam: reuses the same generative model
 * but calls predict() and NEVER update(). This is the decoupling.
 *
 * Maps to hippocampal dual role: fast encoder (Memory Consolidation)
 * AND simulation engine (Counterfactuals). Same spatial maps serve
 * both purposes (Hassabis et al. 2007).
 */
export function predictiveLayerAsSimulator<T>(
  layer: PredictiveLayer<T>
): DecoupledSimulator<T> {
  return {
    simulate(hypothetical: T): T {
      return layer.predict(hypothetical);
    },
  };
}

// ---------------------------------------------------------------------------
// Scenario generators
// ---------------------------------------------------------------------------

/**
 * One scenario per magnitude, highest absolute value first, at most topK.
 * The factory receives the magnitude's index in the signal.
 */
function magnitudeDrivenGenerator<T>(
  signal: (context: GenerationContext<T>) => readonly number[],
  source: string,
  makeIntervention: (actual: T, idx: number) => Intervention<T>,
  topK?: number
): ScenarioGenerator<T> {
  return {
    generate(actual: T, context: GenerationContext<T>): Scenario<T>[] {
      const indexed = signal(context).map((magnitude, idx) => ({ magnitude, idx }));
      indexed.sort((a, b) => Math.abs(b.magnitude) - Math.abs(a.magnitude));

      const selected = topK !== undefined ? indexed.slice(0, topK) : indexed;

      return selected.map(({ idx }) => {
        const intervention = makeIntervention(actual, idx);
        return {
          actual,
          interventions: [intervention],
          hypothetical: intervention.apply(actual),
          source,
        };
      });
    },
  };
}

/**
 * Generate scenarios from the highest-magnitude errors.
 *
 * Sorts recentErrors by absolute value descending, takes topK,
 * and creates one scenario per error using the provided factory.
 * Scenario source: 'error-driven'.
 *
 * Maps to PFC model-based planning triggered by large prediction
 * errors (Daw et al. 2005).
 */
export function errorDrivenGenerator<T>(
  makeIntervention: (actual: T, errorIdx: number) => Intervention<T>,
  topK?: number
): ScenarioGenerator<T> {
  return magnitudeDrivenGenerator(
    (context) => context.recentErrors,
    'error-driven',
    makeIntervention,
    topK
  );
}

/**
 * Generate scenarios from the highest-magnitude Observer divergences.
 *
 * Sorts recentDivergences by absolute value descending, takes topK,
 * and creates one scenario per divergence using the provided factory.
 * Scenario source: 'divergence-driven'.
 *
 * Observer → Counterfactuals seam: pass `Divergence.magnitude` values
 * as `GenerationContext.recentDivergences`.
 */
export function divergenceDrivenGenerator<T>(
  makeIntervention: (actual: T, divergenceIdx: number) => Intervention<T>,
  topK?: number
): ScenarioGenerator<T> {
  return magnitudeDrivenGenerator(
    (context) => context.recentDivergences,
    'divergence-driven',
    makeIntervention,
    topK
  );
}

/**
 * Generate scenarios by branching at narrative episode boundaries.
 *
 * One scenario per episode — the episode boundary is the branch point.
 *
 * Maps to shared DMN substrate for memory and future simulation
 * (Buckner & Carroll 2007).
 */
export function narrativeBranchGenerator<T>(
  branchAt: (actual: T, episode: Episode<T>) => Intervention<T>
): ScenarioGenerator<T> {
  return {
    generate(actual: T, context: GenerationContext<T>): Scenario<T>[] {
      return context.narrativeEpisodes.map((episode) => {
        const intervention = branchAt(actual, episode);
        return {
          actual,
          interventions: [intervention],
          hypothetical: intervention.apply(actual),
          source: 'narrative-branch',
        };
      });
    },
  };
}

/**
 * Generate scenarios by random perturbation.
 *
 * Produces `count` scenarios using the provided perturbation factory.
 * The explorationBreadth from context is passed through to the factory.
 *
 * Maps to stochastic exploration in hippocampal preplay
 * (Dragoi & Tonegawa 2013).
 */
export function stochasticGenerator<T>(
  perturb: (actual: T, breadth: number) => Intervention<T>,
  count: number
): ScenarioGenerator<T> {
  return {
    generate(actual: T, context: GenerationContext<T>): Scenario<T>[] {
      return Array.from({ length: count }, () => {
        const intervention = perturb(actual, context.explorationBreadth);
        return {
          actual,
          interventions: [intervention],
          hypothetical: intervention.apply(actual),
          source: 'stochastic',
        };
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Contrastive evaluators
// ---------------------------------------------------------------------------

/**
 * Absolute difference evaluator.
 *
 * The simplest contrastive measure: |simulated - actual|.
 * Suitable when T is numeric.
 */
export function absoluteContrast(): ContrastiveEvaluator<number> {
  return {
    contrast(simulated: number, actual: number): number {
      return Math.abs(simulated - actual);
    },
  };
}

// ---------------------------------------------------------------------------
// Engine factory
// ---------------------------------------------------------------------------

/**
 * Create a counterfactual engine. It holds no state between calls.
 *
 * Pipeline per evaluate() call:
 * 1. All generators produce scenarios from (actual, context)
 * 2. Scenarios are merged
 * 3. Every scenario is simulated (decoupled — no update)
 * 4. Contrastive value is computed for each outcome
 * 5. Outcomes are sorted by contrastive value descending
 * 6. The top maxScenarios outcomes are returned
 *
 * Maps to hippocampal-PFC circuit: hippocampus generates candidates,
 * PFC evaluates, OFC ranks, working memory bounds the set
 * (Daw et al. 2005; Wallis 2007; Cowan 2001).
 */
export function createCounterfactualEngine<T>(
  config: CounterfactualEngineConfig<T>
): CounterfactualEngine<T> {
  return {
    evaluate(actual: T, context: GenerationContext<T>): CounterfactualOutcome<T>[] {
      // 1. Generate scenarios from all generators
      const allScenarios: Scenario<T>[] = [];
      for (const gen of config.generators) {
        allScenarios.push(...gen.generate(actual, context));
      }

      if (allScenarios.length === 0) return [];

      // 2. Simulate each scenario and compute contrastive value
      const actualOutcome = config.simulator.simulate(actual);
      const outcomes: CounterfactualOutcome<T>[] = allScenarios.map((scenario) => {
        const simulatedOutcome = config.simulator.simulate(scenario.hypothetical);
        const contrastiveValue = config.evaluator.contrast(simulatedOutcome, actualOutcome);
        return { scenario, simulatedOutcome, actualOutcome, contrastiveValue };
      });

      // 3. Sort by contrastive value descending
      outcomes.sort((a, b) => b.contrastiveValue - a.contrastiveValue);

      // 4. Return the top maxScenarios outcomes
      return outcomes.slice(0, config.maxScenarios);
    },
  };
}

// ---------------------------------------------------------------------------
// Composition bridges
// ---------------------------------------------------------------------------

/**
 * Convert high-contrastive counterfactual outcomes into memory traces.
 *
 * Bridge to Memory Consolidation: outcomes with high contrastive value
 * become high-priority traces for consolidation, ensuring the system
 * preferentially remembers surprising hypotheticals.
 *
 * Trace i is stamped `clock() + i`; `clock` is read once per call.
 *
 * Maps to hippocampal encoding of prediction-error-weighted events
 * (Kumaran & McClelland 2012).
 */
export function outcomesAsTraces<T>(
  outcomes: readonly CounterfactualOutcome<T>[],
  scaleFactor: number,
  clock: () => number = Date.now
): Trace<T>[] {
  const now = clock();
  return outcomes.map((outcome, i) => ({
    content: outcome.simulatedOutcome,
    timestamp: now + i,
    marker: toSomaticMarker(outcome.contrastiveValue * scaleFactor),
  }));
}
