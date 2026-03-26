// ---------------------------------------------------------------------------
// Pattern Wiring — instantiate all 11 neuro-patterns for ForagerState
// ---------------------------------------------------------------------------

import {
  createAfferentTransducer,
  createConsolidationLoop,
  createCounterfactualEngine,
  createDefaultDialConfig,
  createDefaultSignalRouter,
  createDialController,
  createExperienceBuffer,
  createNarrativeSelf,
  createObserver,
  createPandemonium,
  createPredictiveHierarchy,
  createRepertoire,
  createWorkspace,
  dualRouteDraftStrategy,
  recencyEditorial,
  temporalSegmentation,
  tagCoherence,
  winnerTakeAll,
  prioritizedReplay,
  errorDrivenGenerator,
  latestOutputBelief,
  errorMinimizationDesire,
  linearRationalizer,
  createIntentionalStanceAdapter,
  majorityCrossCheck,
  type AfferentTransducer,
  type ConsolidationLoop,
  type CounterfactualEngine,
  type DialController,
  type IntentionalStanceAdapter,
  type NarrativeSelf,
  type Observer,
  type Pandemonium,
  type PredictiveHierarchy,
  type Repertoire,
  type Workspace,
  type PredictiveLayer,
  type Demon,
  type DivergenceStrategy,
  type Trace,
} from '@celom/neuro-patterns';
import type { Action, ForagerState } from '../simulation/types';

// ---- Predictive Hierarchy --------------------------------------------------

function createForagerPredictionLayer(): PredictiveLayer<ForagerState> {
  return {
    predict(context: ForagerState): ForagerState {
      const dx = Math.round(Math.cos(context.heading));
      const dy = Math.round(Math.sin(context.heading));
      return {
        ...context,
        energy: Math.max(0, context.energy - 0.008),
        position: [context.position[0] + dx, context.position[1] + dy],
        tick: context.tick + 1,
      };
    },
    computeError(prediction: ForagerState, actual: ForagerState): ForagerState {
      return {
        ...actual,
        energy: actual.energy - prediction.energy,
        arousal: actual.arousal - prediction.arousal,
        stress: actual.stress - prediction.stress,
        predictionError: Math.abs(actual.energy - prediction.energy) +
          Math.abs(actual.arousal - prediction.arousal),
      };
    },
    update(): void {
      // Stateless — learning happens through theory revision
    },
  };
}

export function createForagerPrediction(): PredictiveHierarchy<ForagerState> {
  return createPredictiveHierarchy([createForagerPredictionLayer()]);
}

// ---- Pandemonium (Demons) --------------------------------------------------

function actionDemon(
  _id: string,
  action: Action,
  evaluator: (input: ForagerState) => number,
): Demon<ForagerState, ForagerState> {
  return {
    evaluate(input: ForagerState) {
      return {
        output: { ...input, lastAction: action },
        strength: evaluator(input),
      };
    },
  };
}

export function createForagerPandemonium(): Pandemonium<ForagerState, ForagerState> {
  const demons: Demon<ForagerState, ForagerState>[] = [
    actionDemon('forage-known', 'move-forward', (s) => {
      const nearestFood = s.visibleCells
        .filter((c) => c.type === 'nutrient')
        .sort((a, b) => a.distance - b.distance)[0];
      if (!nearestFood) return 0.1;
      return (1 - s.energy) * (1 / (nearestFood.distance + 1)) * 0.8;
    }),
    actionDemon('explore', 'move-forward', (s) => {
      const hasVisibleFood = s.visibleCells.some((c) => c.type === 'nutrient');
      return hasVisibleFood ? 0.1 : 0.4 + s.energy * 0.2;
    }),
    actionDemon('flee', 'flee', (s) => {
      const nearestThreat = s.visibleCells
        .filter((c) => c.type === 'toxin')
        .sort((a, b) => a.distance - b.distance)[0];
      if (!nearestThreat) return 0;
      return (1 / (nearestThreat.distance + 0.5)) * 0.9;
    }),
    actionDemon('rest', 'wait', (s) => {
      return s.energy > 0.7 ? 0.2 : 0.05;
    }),
    actionDemon('eat', 'eat', (s) => {
      const atFood = s.visibleCells.some(
        (c) => c.type === 'nutrient' && c.distance < 1.5,
      );
      return atFood ? (1 - s.energy) * 0.95 : 0;
    }),
    actionDemon('test-theory', 'move-forward', (s) => {
      return s.activeTheory.confidence < 0.4 ? 0.5 : 0.05;
    }),
  ];

  return createPandemonium(demons, winnerTakeAll());
}

// ---- Workspace -------------------------------------------------------------

export function createForagerWorkspace(): Workspace<ForagerState> {
  return createWorkspace<ForagerState>();
}

// ---- Afferent Transducer ---------------------------------------------------

export function createForagerTransducer(): AfferentTransducer<ForagerState> {
  return createAfferentTransducer<ForagerState>({
    checks: [
      {
        dimension: 'valence',
        check: (s: ForagerState) =>
          s.energy > 0.5 ? s.energy * 0.5 : Math.max(0, 1 - s.energy) * 0.2,
      },
      {
        dimension: 'arousal',
        check: (s: ForagerState) => {
          const threats = s.visibleCells.filter((c) => c.type === 'toxin');
          return threats.length > 0
            ? Math.min(1, 0.4 + threats.length * 0.2)
            : s.arousal;
        },
      },
      {
        dimension: 'novelty',
        check: (s: ForagerState) => Math.min(1, Math.max(0, s.predictionError)),
      },
      {
        dimension: 'goal-relevance',
        check: (s: ForagerState) => {
          const hasFood = s.visibleCells.some((c) => c.type === 'nutrient');
          return hasFood ? 0.7 + (1 - s.energy) * 0.3 : 0.2;
        },
      },
      {
        dimension: 'conflict',
        check: (s: ForagerState) => {
          const hasFood = s.visibleCells.some((c) => c.type === 'nutrient');
          const hasThreat = s.visibleCells.some((c) => c.type === 'toxin');
          return hasFood && hasThreat ? 0.8 : 0.1;
        },
      },
    ],
    draftStrategy: dualRouteDraftStrategy(),
    router: createDefaultSignalRouter(),
    interactions: [],
  });
}

// ---- Neuromodulatory Dial --------------------------------------------------

export function createForagerDial(): DialController {
  const config = createDefaultDialConfig();
  return createDialController({
    ...config,
    interactions: [
      ...config.interactions,
    ],
  });
}

// ---- Observer --------------------------------------------------------------

function foragerDivergenceStrategy(): DivergenceStrategy<ForagerState> {
  return {
    compare(report, observation) {
      const rAction = report.content.lastAction;
      const oAction = observation.content.lastAction;
      if (rAction !== oAction) return 0.5;
      return null;
    },
  };
}

export function createForagerObserver(): Observer<ForagerState> {
  return createObserver<ForagerState>({
    strategy: foragerDivergenceStrategy(),
  });
}

// ---- Narrative Self --------------------------------------------------------

export function createForagerNarrative(): NarrativeSelf<ForagerState> {
  const traceStore: Trace<ForagerState>[] = [];

  return createNarrativeSelf<ForagerState>({
    traceSource: () => traceStore,
    segmentation: temporalSegmentation<ForagerState>(
      5,
      (contents) => contents[contents.length - 1] ?? ({} as ForagerState),
    ),
    editorial: recencyEditorial(0.1),
    coherence: tagCoherence<ForagerState>(),
  });
}

// ---- Memory Consolidation --------------------------------------------------

export function createForagerConsolidation(): ConsolidationLoop<ForagerState> {
  const buffer = createExperienceBuffer<ForagerState>(50);
  return createConsolidationLoop<ForagerState>(
    buffer,
    prioritizedReplay(5),
    { consolidate() { /* store high-salience experiences */ } },
  );
}

// ---- Counterfactual Engine -------------------------------------------------

export function createForagerCounterfactuals(): CounterfactualEngine<ForagerState> {
  return createCounterfactualEngine<ForagerState>({
    generators: [
      errorDrivenGenerator<ForagerState>(
        (_actual, errorIdx) => ({
          variable: `action-${errorIdx}`,
          apply: (s: ForagerState) => ({
            ...s,
            lastAction: (['turn-left', 'turn-right', 'flee'] as const)[
              errorIdx % 3
            ],
          }),
        }),
        3,
      ),
    ],
    simulator: {
      simulate(hypothetical: ForagerState): ForagerState {
        return hypothetical;
      },
    },
    evaluator: {
      contrast(simulated: ForagerState, actual: ForagerState): number {
        return Math.abs(simulated.energy - actual.energy);
      },
    },
    maxScenarios: 5,
  });
}

// ---- Intentional Stance Adapter --------------------------------------------

export function createForagerIntentionalStance(): IntentionalStanceAdapter<ForagerState> {
  let lastObserved: ForagerState | undefined;

  return createIntentionalStanceAdapter<ForagerState>({
    tap: {
      observe(): ForagerState {
        return lastObserved ?? ({
          energy: 0.5,
          arousal: 0,
          stress: 0,
          position: [0, 0] as [number, number],
          heading: 0,
          visibleCells: [],
          lastAction: 'wait' as const,
          activeTheory: {
            rules: new Map(),
            confidence: 0.5,
            formationTick: 0,
            refutationCount: 0,
          },
          theoryCandidates: [],
          predictionError: 0,
          tick: 0,
        });
      },
    },
    beliefStrategy: latestOutputBelief(),
    desireStrategy: errorMinimizationDesire<ForagerState>(
      (s) => 1 - s.energy,
    ),
    rationalizer: linearRationalizer<ForagerState>(
      (a, b, t) => ({
        ...a,
        energy: a.energy + (b.energy - a.energy) * t,
      }),
      0.5,
    ),
    accuracy: (predicted: ForagerState, actual: ForagerState) =>
      1 - Math.abs(predicted.energy - actual.energy),
    demotionThreshold: 0.3,
    windowSize: 10,
  });
}

// ---- Adaptive Repertoire ---------------------------------------------------

export function createForagerRepertoire(): Repertoire<ForagerState, ForagerState> {
  return createRepertoire<ForagerState, ForagerState>({
    members: [
      {
        id: 'cautious',
        contribute(input: ForagerState) {
          return {
            output: { ...input, lastAction: (input.energy < 0.3 ? 'flee' : 'wait') as ForagerState['lastAction'] },
            weight: 1 - input.energy,
            memberId: 'cautious',
          };
        },
      },
      {
        id: 'bold',
        contribute(input: ForagerState) {
          return {
            output: { ...input, lastAction: 'move-forward' as const },
            weight: input.energy,
            memberId: 'bold',
          };
        },
      },
      {
        id: 'curious',
        contribute(input: ForagerState) {
          return {
            output: { ...input, lastAction: 'move-forward' as const },
            weight: input.activeTheory.confidence < 0.5 ? 0.8 : 0.2,
            memberId: 'curious',
          };
        },
      },
    ],
    aggregator: majorityCrossCheck<ForagerState>(),
  });
}
