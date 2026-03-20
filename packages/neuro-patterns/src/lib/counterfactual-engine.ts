import type { NeuralPattern } from './neural-pattern.js';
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
  readonly recentErrors: readonly number[];
  readonly recentDivergences: readonly number[];
  readonly narrativeEpisodes: readonly Episode<T>[];
  readonly explorationBreadth: number;
}

/**
 * Configuration for the counterfactual engine.
 *
 * maxScenarios is LOAD-BEARING: without it, the Armchair Philosopher
 * anti-pattern is structurally possible (endless simulation without acting).
 * Maps to working memory capacity constraint ~3-5 (Cowan 2001).
 */
export interface CounterfactualEngineConfig<T> {
  readonly simulator: DecoupledSimulator<T>;
  readonly generators: readonly ScenarioGenerator<T>[];
  readonly evaluator: ContrastiveEvaluator<T>;
  readonly maxScenarios: number;
}

/**
 * Stateless per cycle — same inputs, same outputs.
 * History belongs to Memory Consolidation, not the engine.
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
 * Generate scenarios from the highest-magnitude errors.
 *
 * Sorts recentErrors by absolute value descending, takes topK,
 * and creates one scenario per error using the provided factory.
 *
 * Maps to PFC model-based planning triggered by large prediction
 * errors (Daw et al. 2005).
 */
export function errorDrivenGenerator<T>(
  makeIntervention: (actual: T, errorIdx: number) => Intervention<T>,
  topK?: number
): ScenarioGenerator<T> {
  return {
    generate(actual: T, context: GenerationContext<T>): Scenario<T>[] {
      const indexed = context.recentErrors.map((err, idx) => ({ err, idx }));
      indexed.sort((a, b) => Math.abs(b.err) - Math.abs(a.err));

      const selected = topK !== undefined ? indexed.slice(0, topK) : indexed;

      return selected.map(({ idx }) => {
        const intervention = makeIntervention(actual, idx);
        return {
          actual,
          interventions: [intervention],
          hypothetical: intervention.apply(actual),
          source: 'error-driven',
        };
      });
    },
  };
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
 * Create a stateless counterfactual engine.
 *
 * Pipeline per evaluate() call:
 * 1. All generators produce scenarios from (actual, context)
 * 2. Scenarios are merged
 * 3. Each scenario is simulated (decoupled — no update)
 * 4. Contrastive value is computed for each outcome
 * 5. Outcomes are sorted by contrastive value descending
 * 6. Truncated to maxScenarios budget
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

      // 4. Truncate to budget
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
 * Maps to hippocampal encoding of prediction-error-weighted events
 * (Kumaran & McClelland 2012).
 */
export function outcomesAsTraces<T>(
  outcomes: readonly CounterfactualOutcome<T>[],
  scaleFactor: number
): Trace<T>[] {
  const now = Date.now();
  return outcomes.map((outcome, i) => ({
    content: outcome.simulatedOutcome,
    timestamp: now + i,
    marker: toSomaticMarker(outcome.contrastiveValue * scaleFactor),
  }));
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type CounterfactualParticipants =
  | 'intervention'
  | 'scenario'
  | 'simulator'
  | 'generator'
  | 'evaluator'
  | 'context'
  | 'engine';

export const COUNTERFACTUAL_ENGINE: NeuralPattern<CounterfactualParticipants> = {
  name: 'Repertoire of Counterfactuals',

  intent:
    'Enable decoupled modal reasoning by generating hypothetical scenarios, simulating their consequences without updating the world model, and ranking outcomes by contrastive value.',

  motivation:
    'Prediction extrapolates from current state; counterfactual reasoning explores what WOULD happen under interventions that have NOT occurred. This is a categorically distinct cognitive mode — it requires decoupled simulation (not coupled to sensory-motor loop). Constructor theory is fundamentally about counterfactuals: which transformations are possible and which are impossible. A system that reasons counterfactually can represent constructor-theoretic claims about reality.',

  participants: {
    intervention: {
      name: 'Intervention',
      role: "Pearl's do-operator: a state-independent transformation that alters one variable while preserving others. Without it, counterfactual collapses to prediction.",
    },
    scenario: {
      name: 'Scenario',
      role: 'Pairs actual state with hypothetical alternative produced by intervention. The pairing enables contrastive evaluation — neither alone is sufficient.',
    },
    simulator: {
      name: 'DecoupledSimulator',
      role: 'Runs predictions in decoupled mode (predict without update). THE key participant: decoupling prevents imagined outcomes from contaminating the world model.',
    },
    generator: {
      name: 'ScenarioGenerator',
      role: 'Mechanically produces scenarios from structural properties (error magnitudes, episode boundaries, random perturbation). Anti-Cartesian: no intelligent selection.',
    },
    evaluator: {
      name: 'ContrastiveEvaluator',
      role: 'Ranks outcomes by contrastive value. Without evaluation, all counterfactuals are equally irrelevant. Maps to OFC valuation (Wallis 2007).',
    },
    context: {
      name: 'GenerationContext',
      role: 'Structured bridge to composed patterns. Assembly is mechanical: Observer divergences, NarrativeSelf trajectory, Dial DA level converge without semantic interpretation.',
    },
    engine: {
      name: 'CounterfactualEngine',
      role: 'Orchestrates the generate-simulate-evaluate pipeline. Stateless per cycle — history belongs to Memory Consolidation.',
    },
  },

  collaborations: [
    {
      between: ['engine', 'generator'],
      description:
        'Engine delegates scenario production to generators, merging their outputs. Multiple generators contribute different exploration strategies.',
    },
    {
      between: ['engine', 'simulator'],
      description:
        'Engine passes each hypothetical through the simulator to obtain simulated outcomes. Simulator NEVER calls update — this is the decoupling invariant.',
    },
    {
      between: ['engine', 'evaluator'],
      description:
        'Engine asks evaluator to rank each outcome by comparing simulated vs actual outcomes. Evaluator provides the contrastive signal that makes counterfactuals actionable.',
    },
    {
      between: ['generator', 'context'],
      description:
        'Generators read from GenerationContext to decide which scenarios to produce. Context provides error signals, narrative trajectory, and exploration breadth.',
    },
    {
      between: ['intervention', 'scenario'],
      description:
        'Interventions transform actual state into hypothetical alternatives. Scenarios capture the pairing for downstream evaluation.',
    },
  ],

  consequences: {
    benefits: [
      'Enables modal reasoning — reasoning about what WOULD happen, not just what WILL happen.',
      'Decoupled simulation preserves world model integrity while exploring alternatives.',
      'Contrastive ranking focuses attention on the most informative hypotheticals.',
      'Composes with all existing patterns: Predictive Loop provides the simulator, Memory Consolidation provides consolidated knowledge, Narrative Self provides branch points, Dial modulates exploration parameters, Observer provides error signals.',
      'Stateless per cycle — no hidden state accumulation or memory leaks.',
    ],
    liabilities: [
      'THE OMNISCIENT SIMULATOR: if simulation is too accurate, counterfactuals lose epistemic value (already known).',
      'THE ARMCHAIR PHILOSOPHER: without maxScenarios budget, system can simulate endlessly without acting.',
      'THE CRYSTAL BALL: simulation results are conjectures, not reliable foresight. Must not be treated as observations.',
      'THE HOMUNCULUS QUESTIONER: generators must be mechanical, not intelligent agents choosing interesting scenarios.',
      'Simulation accuracy is bounded by the quality of the underlying predictive model — garbage in, garbage out.',
      'Cannot self-validate: counterfactual accuracy requires eventual empirical testing.',
    ],
  },

  knownUses: [
    {
      model: "Pearl's Causal Inference (2009)",
      description:
        'The do-calculus formalizes interventions as graph surgery on causal models, enabling counterfactual reasoning from observational data.',
    },
    {
      model: 'Model-Based Reinforcement Learning (Daw et al. 2005)',
      description:
        'Agent maintains a transition model and plans by simulating trajectories through it, evaluating hypothetical action sequences.',
    },
    {
      model: 'Monte Carlo Tree Search (Coulom 2006)',
      description:
        'Explores game trees by simulating random playouts from hypothetical positions, ranking moves by simulated value.',
    },
    {
      model: 'Counterfactual Explanations in XAI (Wachter et al. 2017)',
      description:
        "Generates 'what would need to change' scenarios to explain model decisions, using contrastive evaluation against the actual outcome.",
    },
    {
      model: 'Hippocampal Preplay (Dragoi & Tonegawa 2011)',
      description:
        'Place cells fire in novel sequences representing unexplored trajectories — the brain generating counterfactual spatial paths before traversing them.',
    },
    {
      model: 'Scenario Planning (Schwartz 1991)',
      description:
        'Organizations generate multiple plausible futures by varying key uncertainties, evaluating strategies against each scenario.',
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
    'Intentional Stance Adapter',
  ],
};
