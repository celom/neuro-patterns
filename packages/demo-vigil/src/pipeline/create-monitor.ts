import {
  createAfferentTransducer,
  createPredictiveHierarchy,
  createPandemonium,
  createWorkspace,
  createDialController,
  createDefaultDialConfig,
  createExperienceBuffer,
  createConsolidationLoop,
  createObserver,
  createNarrativeSelf,
  createCounterfactualEngine,
  createIntentionalStanceAdapter,
  createRepertoire,
  winnerTakeAll,
  prioritizedReplay,
  dualRouteDraftStrategy,
  createDefaultSignalRouter,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  stochasticGenerator,
  latestOutputBelief,
  directionalDesire,
  linearRationalizer,
  type DivergenceStrategy,
  type SelfReport,
  type Observation,
  type PredictiveLayer,
  type Specialist,
  type ConsolidationTarget,
  type RepertoireMember,
} from '@neuro-patterns/neuro-patterns';
import {
  createTopology,
  createCognitiveLoop,
  type DomainAdapter,
  type CognitiveLoop,
  type TickTrace,
} from '@neuro-patterns/cognitive-loop';
import type { MonitorConfig, SensorReading } from '../domain/types';
import {
  createBaselineStats,
  updateBaseline,
  createNormalDemon,
  createSpikeDemon,
  createDriftDemon,
  createFaultDemon,
} from './demons';

/**
 * Create the Vigil cognitive monitor.
 *
 * Wires all 12 neuro-patterns through the cognitive-loop topology builder.
 * ~150 lines vs 800+ in manual demos.
 */
export function createMonitor(
  config: MonitorConfig,
  onTick?: (trace: TickTrace<SensorReading>) => void,
): CognitiveLoop<SensorReading> {
  const stats = createBaselineStats();

  // --- Domain adapter ---
  const adapter: DomainAdapter<SensorReading> = {
    perceive() {
      const reading = config.generator.next();
      updateBaseline(stats, reading.value);
      return reading;
    },
    act(action) {
      config.onAction?.(action);
    },
  };

  // --- Pattern 12: Afferent Transducer (5-dim appraisal) ---
  const transducer = createAfferentTransducer<SensorReading>({
    checks: [
      {
        dimension: 'valence',
        check: (r) => (Number.isNaN(r.value) ? 0.2 : r.value > (stats.mean || 70) ? 0.7 : 0.4),
      },
      {
        dimension: 'arousal',
        check: (r) => {
          if (Number.isNaN(r.value)) return 0.9;
          const z = stats.variance > 0 ? Math.abs(r.value - stats.mean) / Math.sqrt(stats.variance) : 0;
          return Math.min(1, z / 5);
        },
      },
      {
        dimension: 'novelty',
        check: (r) => {
          if (Number.isNaN(r.value) || stats.count < 5) return 0.5;
          const z = Math.abs(r.value - stats.mean) / Math.sqrt(Math.max(stats.variance, 0.01));
          return Math.min(1, z / 4);
        },
      },
      {
        dimension: 'goal-relevance',
        check: (r) => {
          if (Number.isNaN(r.value)) return 0.8;
          const z = stats.variance > 0 ? Math.abs(r.value - stats.mean) / Math.sqrt(stats.variance) : 0;
          return z > 2 ? 0.9 : 0.3;
        },
      },
      {
        dimension: 'conflict',
        check: (r) => {
          if (Number.isNaN(r.value)) return 0.7;
          // Conflict rises when near decision boundary (z ~ 2-3)
          const z = stats.variance > 0 ? Math.abs(r.value - stats.mean) / Math.sqrt(stats.variance) : 0;
          return z > 2 && z < 4 ? 0.6 : 0.1;
        },
      },
    ],
    draftStrategy: dualRouteDraftStrategy(),
    router: createDefaultSignalRouter(),
  });

  // --- Pattern 1: Predictive Hierarchy (EMA predictor) ---
  let emaState = 70;
  const emaLayer: PredictiveLayer<SensorReading> = {
    predict(context) {
      return { ...context, value: emaState };
    },
    computeError(prediction, actual) {
      const err = Number.isNaN(actual.value) ? 0 : actual.value - prediction.value;
      return { ...actual, value: err };
    },
    update(error) {
      if (!Number.isNaN(error.value)) {
        emaState += 0.15 * error.value;
      }
    },
    state() {
      return { value: emaState, timestamp: 0, channel: 'ema' };
    },
  };
  const hierarchy = createPredictiveHierarchy([emaLayer]);

  // --- Pattern 2: Pandemonium (4 interpretation demons) ---
  const demons = [
    createNormalDemon(stats),
    createSpikeDemon(stats),
    createDriftDemon(stats),
    createFaultDemon(),
  ];
  const pandemonium = createPandemonium(demons, winnerTakeAll());

  // --- Pattern 3: Global Workspace ---
  const workspace = createWorkspace<SensorReading>();

  // --- Pattern 8: Neuromodulatory Dial ---
  const dial = createDialController(createDefaultDialConfig());

  // --- Pattern 5: Memory Consolidation ---
  const buffer = createExperienceBuffer<SensorReading>(100);
  const consolidationTarget: ConsolidationTarget<SensorReading> = {
    consolidate() {
      // In a real system, would update long-term model
    },
  };
  const consolidation = createConsolidationLoop(
    buffer,
    prioritizedReplay(5),
    consolidationTarget,
  );

  // --- Pattern 6: Heterophenomenological Observer ---
  const divergenceStrategy: DivergenceStrategy<SensorReading> = {
    compare(report: SelfReport<SensorReading>, observation: Observation<SensorReading>) {
      if (Math.abs(report.timestamp - observation.timestamp) > 20) return null;
      const diff = Math.abs(
        (report.content?.value ?? 0) - (observation.content?.value ?? 0),
      );
      return diff * report.confidence;
    },
  };
  const observer = createObserver<SensorReading>({
    strategy: divergenceStrategy,
  });

  // --- Pattern 9: Narrative Self ---
  const narrative = createNarrativeSelf<SensorReading>({
    traceSource: () => buffer.traces(),
    segmentation: temporalSegmentation(5, (contents) => contents[contents.length - 1]),
    editorial: recencyEditorial(0.1),
    coherence: tagCoherence(),
  });

  // --- Pattern 10: Counterfactual Engine ---
  const counterfactuals = createCounterfactualEngine<SensorReading>({
    simulator: {
      simulate(hyp) {
        return { ...hyp, value: emaState + (hyp.value - emaState) * 1.5 };
      },
    },
    generators: [
      stochasticGenerator(
        (actual, breadth) => ({
          variable: 'value',
          apply: (s) => ({
            ...s,
            value: s.value + (Math.random() - 0.5) * breadth * 20,
          }),
        }),
        2,
      ),
    ],
    evaluator: {
      contrast(simulated, actual) {
        return Math.abs(simulated.value - actual.value);
      },
    },
    maxScenarios: 3,
  });

  // --- Pattern 11: Intentional Stance Adapter ---
  let lastReading: SensorReading = { value: 70, timestamp: 0, channel: config.channel };
  const stance = createIntentionalStanceAdapter<SensorReading>({
    tap: {
      observe: () => lastReading,
    },
    beliefStrategy: latestOutputBelief(),
    desireStrategy: directionalDesire(
      (a, b) => a.value - b.value,
      5,
    ),
    rationalizer: linearRationalizer(
      (a, b, t) => ({ ...a, value: a.value + (b.value - a.value) * t }),
      0.5,
    ),
    accuracy: (predicted, actual) =>
      1 / (1 + Math.abs(predicted.value - actual.value)),
    demotionThreshold: 0.3,
    windowSize: 10,
  });

  // --- Pattern 7: Adaptive Repertoire ---
  const repertoireMembers: RepertoireMember<SensorReading, SensorReading>[] = [
    {
      id: 'ema-fast',
      contribute(input) {
        const fast = stats.mean + 0.3 * (input.value - stats.mean);
        return { output: { ...input, value: fast }, weight: 0.5, memberId: 'ema-fast' };
      },
    },
    {
      id: 'ema-slow',
      contribute(input) {
        return { output: { ...input, value: stats.mean }, weight: 0.5, memberId: 'ema-slow' };
      },
    },
  ];
  const repertoire = createRepertoire({
    members: repertoireMembers,
    aggregator: {
      aggregate(contributions) {
        const totalWeight = contributions.reduce((s, c) => s + c.weight, 0);
        const weightedValue = contributions.reduce((s, c) => s + c.output.value * c.weight, 0);
        const avg = totalWeight > 0 ? weightedValue / totalWeight : 0;
        const maxDiff = Math.max(
          ...contributions.map((c) => Math.abs(c.output.value - avg)),
          0,
        );
        return {
          output: { ...contributions[0].output, value: avg },
          disagreement: maxDiff,
          contributors: contributions.length,
        };
      },
    },
  });

  // --- Cross-pattern bridges ---
  // Workspace specialist that buffers broadcasts for memory consolidation
  const memorySpecialist: Specialist<SensorReading> = {
    propose: () => null,
    receive(broadcast) {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
  workspace.subscribe('memory', memorySpecialist);

  // Track last reading for intentional stance
  const stanceSpecialist: Specialist<SensorReading> = {
    propose: () => null,
    receive(broadcast) {
      lastReading = broadcast.content;
    },
  };
  workspace.subscribe('stance-tracker', stanceSpecialist);

  // --- Wire through framework ---
  const topology = createTopology(adapter)
    .withTransducer(transducer)
    .withPrediction(hierarchy)
    .withCompetition(pandemonium)
    .withWorkspace(workspace)
    .withDial(dial)
    .withObserver(observer)
    .withNarrative(narrative)
    .withConsolidation(consolidation)
    .withCounterfactuals(counterfactuals)
    .withIntentionalStance(stance)
    .withRepertoire(repertoire)
    .withOnTick((trace) => onTick?.(trace))
    .build();

  return createCognitiveLoop(topology);
}
