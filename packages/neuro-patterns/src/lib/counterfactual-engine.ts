import type { PredictiveLayer } from './predictive-loop.js';
import { toSomaticMarker, type Trace } from './memory-consolidation.js';
import type { Episode } from './narrative-self.js';

/**
 * Pearl's do-operator: maps an actual state to a hypothetical one. Holds
 * no reference to the state it is applied to.
 */
export interface Intervention<T> {
  /** Label of the intervened variable. */
  readonly variable: string;
  apply(actual: T): T;
}

/** An actual state, the interventions applied to it, and the result. */
export interface Scenario<T> {
  readonly actual: T;
  readonly interventions: readonly Intervention<T>[];
  readonly hypothetical: T;
  /** Producing generator, e.g. `'error-driven'`. */
  readonly source: string;
}

/** Predicts an outcome without updating the model. */
export interface DecoupledSimulator<T> {
  simulate(hypothetical: T): T;
}

/** Produces scenarios from the actual state and context. */
export interface ScenarioGenerator<T> {
  generate(actual: T, context: GenerationContext<T>): Scenario<T>[];
}

/** Scores a simulated outcome against the actual one; higher ranks first. */
export interface ContrastiveEvaluator<T> {
  contrast(simulated: T, actual: T): number;
}

/** One simulated and scored scenario. */
export interface CounterfactualOutcome<T> {
  readonly scenario: Scenario<T>;
  readonly simulatedOutcome: T;
  /** Simulation of the unmodified actual state. */
  readonly actualOutcome: T;
  readonly contrastiveValue: number;
}

/** Signals from composed patterns, each read by one built-in generator. */
export interface GenerationContext<T> {
  /** Prediction-error magnitudes. Read by {@link errorDrivenGenerator}. */
  readonly recentErrors: readonly number[];
  /** Observer divergence magnitudes. Read by {@link divergenceDrivenGenerator}. */
  readonly recentDivergences: readonly number[];
  /** Read by {@link narrativeBranchGenerator}. */
  readonly narrativeEpisodes: readonly Episode<T>[];
  /** Passed to {@link stochasticGenerator}'s `perturb`. */
  readonly explorationBreadth: number;
}

/** Configuration for {@link createCounterfactualEngine}. */
export interface CounterfactualEngineConfig<T> {
  readonly simulator: DecoupledSimulator<T>;
  readonly generators: readonly ScenarioGenerator<T>[];
  readonly evaluator: ContrastiveEvaluator<T>;
  /**
   * Number of outcomes `evaluate` returns, after ranking every generated
   * scenario. The generators bound the simulation work.
   */
  readonly maxScenarios: number;
}

/** Stateless: deterministic generators and simulator give repeatable output. */
export interface CounterfactualEngine<T> {
  evaluate(actual: T, context: GenerationContext<T>): CounterfactualOutcome<T>[];
}

/**
 * Simulate with `layer.predict`: the hypothetical is a layer state, the
 * outcome the level-below signal it predicts. Never calls `update`.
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
 * One scenario per entry of `recentErrors`, largest absolute value first,
 * at most `topK` (default: all). `makeIntervention` receives the entry's
 * index. Source: `'error-driven'`.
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
 * One scenario per entry of `recentDivergences`, largest absolute value
 * first, at most `topK` (default: all). `makeIntervention` receives the
 * entry's index. Source: `'divergence-driven'`.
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

/** One scenario per entry of `narrativeEpisodes`, in order. Source: `'narrative-branch'`. */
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
 * `count` scenarios, each from a fresh `perturb(actual, explorationBreadth)`.
 * Source: `'stochastic'`.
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

/** `|simulated - actual|`. */
export function absoluteContrast(): ContrastiveEvaluator<number> {
  return {
    contrast(simulated: number, actual: number): number {
      return Math.abs(simulated - actual);
    },
  };
}

/**
 * Create a {@link CounterfactualEngine}. `evaluate` collects every
 * generator's scenarios, simulates each and the actual state, contrasts
 * them, and returns the top `maxScenarios` by descending contrastive value.
 * Returns `[]` when no scenarios are generated.
 */
export function createCounterfactualEngine<T>(
  config: CounterfactualEngineConfig<T>
): CounterfactualEngine<T> {
  return {
    evaluate(actual: T, context: GenerationContext<T>): CounterfactualOutcome<T>[] {
      const allScenarios: Scenario<T>[] = [];
      for (const gen of config.generators) {
        allScenarios.push(...gen.generate(actual, context));
      }

      if (allScenarios.length === 0) return [];

      const actualOutcome = config.simulator.simulate(actual);
      const outcomes: CounterfactualOutcome<T>[] = allScenarios.map((scenario) => {
        const simulatedOutcome = config.simulator.simulate(scenario.hypothetical);
        const contrastiveValue = config.evaluator.contrast(simulatedOutcome, actualOutcome);
        return { scenario, simulatedOutcome, actualOutcome, contrastiveValue };
      });

      outcomes.sort((a, b) => b.contrastiveValue - a.contrastiveValue);

      return outcomes.slice(0, config.maxScenarios);
    },
  };
}

/**
 * Convert outcomes into memory traces of their simulated outcomes, with
 * priority `contrastiveValue * scaleFactor` (see {@link toSomaticMarker}).
 * Trace i is stamped `clock() + i`; `clock` is read once per call.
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
