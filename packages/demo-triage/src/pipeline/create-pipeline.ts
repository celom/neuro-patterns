import type {
  NotificationEvent,
  TriagedNotification,
  PipelineStageSnapshot,
} from '../domain/types';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  memberAsDemon,
  type RepertoireMember,
  type Contribution,
  type Repertoire,
  type CrossCheckResult,
} from '@neuro-patterns/neuro-patterns';
import {
  createPandemonium,
  topK,
  type Pandemonium,
  type Bid,
} from '@neuro-patterns/neuro-patterns';
import {
  createWorkspace,
  type Workspace,
  type Broadcast,
  type Specialist,
} from '@neuro-patterns/neuro-patterns';
import {
  createExperienceBuffer,
  createConsolidationLoop,
  prioritizedReplay,
  type ExperienceBuffer,
  type ConsolidationLoop,
  type ConsolidationTarget,
  type Trace,
} from '@neuro-patterns/neuro-patterns';
import {
  createPredictiveHierarchy,
  type PredictiveHierarchy,
  type PredictiveLayer,
} from '@neuro-patterns/neuro-patterns';
import {
  createObserver,
  confidenceWeightedDivergence,
  type Observer,
} from '@neuro-patterns/neuro-patterns';
import {
  createDialController,
  createDefaultDialConfig,
  acetylcholineToLearningRate,
  norepinephrineToPrecisionGain,
  daNEReciprocal,
  ne5HTAntagonism,
  type DialController,
  type ModulatorChannel,
  CHANNELS,
} from '@neuro-patterns/neuro-patterns';
import {
  createNarrativeSelf,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  narrativeAsSelfReport,
  type NarrativeSelf,
} from '@neuro-patterns/neuro-patterns';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  absoluteContrast,
  type CounterfactualEngine,
  type CounterfactualOutcome,
} from '@neuro-patterns/neuro-patterns';
import {
  createIntentionalStanceAdapter,
  trendBelief,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
  type IntentionalStanceAdapter,
} from '@neuro-patterns/neuro-patterns';

// ---------------------------------------------------------------------------
// Urgency multipliers
// ---------------------------------------------------------------------------

const URGENCY_MULTIPLIER: Record<string, number> = {
  critical: 1.0,
  high: 0.8,
  medium: 0.5,
  low: 0.25,
  noise: 0.05,
};

// ---------------------------------------------------------------------------
// Three Repertoire Members
// ---------------------------------------------------------------------------

/** Member 1: Channel heuristic — static priority map adjusted by rawUrgency. */
function createChannelHeuristic(): RepertoireMember<
  NotificationEvent,
  number
> {
  const BASE_SCORE: Record<string, number> = {
    system: 85,
    github: 70,
    slack: 55,
    calendar: 45,
    email: 35,
  };

  return {
    id: 'channel-heuristic',
    contribute(input: NotificationEvent): Contribution<number> {
      const base = BASE_SCORE[input.channel] ?? 50;
      const urgency = URGENCY_MULTIPLIER[input.rawUrgency] ?? 0.5;
      const score = Math.min(100, base * urgency);
      return { output: score, weight: 1, memberId: 'channel-heuristic' };
    },
  };
}

/** Member 2: Keyword scanner — scans title+body for urgency keywords. */
function createKeywordScanner(): RepertoireMember<NotificationEvent, number> {
  const KEYWORDS: Record<string, number> = {
    urgent: 25,
    deploy: 15,
    error: 20,
    down: 25,
    failed: 20,
    critical: 25,
    outage: 25,
    security: 20,
    '500': 15,
    meeting: 5,
    fix: 10,
    production: 15,
  };

  return {
    id: 'keyword-scanner',
    contribute(input: NotificationEvent): Contribution<number> {
      const text = `${input.title} ${input.body}`.toLowerCase();
      let score = 20; // baseline
      for (const [keyword, boost] of Object.entries(KEYWORDS)) {
        if (text.includes(keyword)) {
          score += boost;
        }
      }
      score = Math.min(100, score);
      return { output: score, weight: 1, memberId: 'keyword-scanner' };
    },
  };
}

/** Member 3: Recency bias — newer events get higher scores. */
function createRecencyBias(
  windowMs = 60_000
): RepertoireMember<NotificationEvent, number> {
  return {
    id: 'recency-bias',
    contribute(input: NotificationEvent): Contribution<number> {
      const age = Date.now() - input.timestamp;
      const freshness = Math.max(0, 1 - age / windowMs);
      const score = 30 + freshness * 70; // 30-100 range
      return { output: score, weight: 1, memberId: 'recency-bias' };
    },
  };
}

// ---------------------------------------------------------------------------
// Predictive Layer for priority learning
// ---------------------------------------------------------------------------

function createPriorityPredictor(): PredictiveLayer<number> & {
  getState(): { bias: number; lastPrediction: number; lastError: number; learningRate: number };
  setLearningRate(lr: number): void;
} {
  const state = { bias: 0, learningRate: 0.05, lastPrediction: 0, lastError: 0 };

  return {
    predict(context: number): number {
      state.lastPrediction = context + state.bias;
      return state.lastPrediction;
    },
    computeError(prediction: number, actual: number): number {
      state.lastError = actual - prediction;
      return state.lastError;
    },
    update(error: number): void {
      state.bias += error * state.learningRate;
    },
    getState() {
      return {
        bias: state.bias,
        lastPrediction: state.lastPrediction,
        lastError: state.lastError,
        learningRate: state.learningRate,
      };
    },
    setLearningRate(lr: number) {
      state.learningRate = Math.max(0.001, Math.min(0.5, lr));
    },
  };
}

// ---------------------------------------------------------------------------
// Stage state snapshots (for UI visualization)
// ---------------------------------------------------------------------------

export interface RepertoireStageState {
  members: Array<{ id: string; output: number; weight: number }>;
  aggregateScore: number;
  disagreement: number;
}

export interface PandemoniumStageState {
  bids: Array<{ label: string; output: number; strength: number }>;
  winnerOutput: number | null;
}

export interface WorkspaceStageState {
  lastBroadcast: { content: number; source: string; salience: number } | null;
  subscriberCount: number;
}

export interface MemoryStageState {
  bufferSize: number;
  bufferCapacity: number;
  recentTraces: number[];
  lastReplaySize: number;
}

export interface PredictorStageState {
  prediction: number;
  actual: number;
  error: number;
  bias: number;
  learningRate: number;
}

export interface ObserverStageState {
  divergenceCount: number;
  avgMagnitude: number;
  lastModulation: number | null;
  modulationCount: number;
  reportsCount: number;
  observationsCount: number;
}

export interface DialStageState {
  channels: Record<string, { tonic: number; phasic: number; effective: number }>;
  lastDriveCount: number;
  tickCount: number;
}

export interface NarrativeStageState {
  episodeCount: number;
  totalSalience: number;
  coherence: number;
  reconstructedAt: number | null;
}

export interface CounterfactualStageState {
  scenarioCount: number;
  topContrastiveValue: number;
  outcomes: Array<{ hypothetical: number; simulated: number; contrastiveValue: number }>;
}

export interface StanceStageState {
  currentStance: 'physical' | 'design' | 'intentional';
  accuracy: number;
  belief: number;
  beliefConfidence: number;
  desire: number;
  desireStrength: number;
  prediction: number;
}

export interface StageStates {
  repertoire: RepertoireStageState;
  pandemonium: PandemoniumStageState;
  workspace: WorkspaceStageState;
  memory: MemoryStageState;
  predictor: PredictorStageState;
  observer: ObserverStageState;
  dial: DialStageState;
  narrative: NarrativeStageState;
  counterfactual: CounterfactualStageState;
  stance: StanceStageState;
}

// ---------------------------------------------------------------------------
// Pipeline API
// ---------------------------------------------------------------------------

export interface TriagePipeline {
  process(event: NotificationEvent): TriagedNotification;
  consolidate(): void;
  feedbackEngage(eventId: string): void;
  feedbackDismiss(eventId: string): void;
  getStageStates(): StageStates;
  setSensitivity(value: number): void;
  getNarrative(): { episodeCount: number; coherence: number; totalSalience: number } | null;
  getLastCounterfactuals(): CounterfactualOutcome<number>[];
  getStanceInterpretation(): { stance: string; accuracy: number; belief: number; desire: number } | null;
  driveChannel(channel: string, magnitude: number, source: string): void;
}

export function createTriagePipeline(): TriagePipeline {
  // --- Sensitivity control ---
  let sensitivity = 50;

  // --- Modulatable member weights ---
  // Observer-driven modulation adjusts these to re-weight the repertoire
  // and pandemonium based on user feedback divergences.
  const memberWeightMultipliers = new Map<string, number>([
    ['channel-heuristic', 1.0],
    ['keyword-scanner', 1.0],
    ['recency-bias', 1.0],
  ]);

  function withModulatedWeight(
    member: RepertoireMember<NotificationEvent, number>
  ): RepertoireMember<NotificationEvent, number> {
    return {
      id: member.id,
      contribute(input: NotificationEvent): Contribution<number> {
        const c = member.contribute(input);
        const mult = memberWeightMultipliers.get(member.id) ?? 1.0;
        return { ...c, weight: c.weight * mult };
      },
    };
  }

  // --- Stage 1: Adaptive Repertoire ---
  const baseMembers = [
    createChannelHeuristic(),
    createKeywordScanner(),
    createRecencyBias(),
  ];
  const members = baseMembers.map(withModulatedWeight);
  const repertoire: Repertoire<NotificationEvent, number> = createRepertoire({
    members,
    aggregator: weightedAverageCrossCheck(),
  });

  // --- Stage 2: Pandemonium Engine ---
  // Demons use modulated members — weight multipliers flow through
  // memberAsDemon as bid strength.
  const demons = members.map(memberAsDemon);
  const demonLabels = members.map((m) => m.id);
  const pandemonium: Pandemonium<NotificationEvent, number> = createPandemonium(
    demons,
    topK(3)
  );

  // --- Stage 3: Global Workspace ---
  const workspace: Workspace<number> = createWorkspace<number>();
  let subscriberCount = 0;

  // --- Stage 4: Memory Consolidation ---
  const buffer: ExperienceBuffer<number> = createExperienceBuffer<number>(50);

  // --- Stage 5: Predictive Loop ---
  const predictor = createPriorityPredictor();
  const hierarchy: PredictiveHierarchy<number> = createPredictiveHierarchy([
    predictor,
  ]);

  // Consolidation target feeds replayed scores through the predictor
  const consolidationTarget: ConsolidationTarget<number> = {
    consolidate(batch: Trace<number>[]): void {
      for (const t of batch) {
        hierarchy.process(t.content);
      }
    },
  };

  const consolidation: ConsolidationLoop<number> = createConsolidationLoop(
    buffer,
    prioritizedReplay(5),
    consolidationTarget
  );

  // --- Stage 6: Observer ---
  const observer: Observer<number> = createObserver<number>({
    strategy: confidenceWeightedDivergence(100),
    modulationThreshold: 10,
  });

  let modulationCount = 0;

  // --- Stage 7: Neuromodulatory Dial ---
  let dialDriveCount = 0;
  let dialTickCount = 0;

  const dialConfig = createDefaultDialConfig();
  dialConfig.interactions = [daNEReciprocal(), ne5HTAntagonism()];
  const dial: DialController = createDialController(dialConfig);

  // Gain: ACh → predictor learning rate (replaces ad-hoc lr * 0.85)
  dial.registerGain(
    acetylcholineToLearningRate(
      (lr) => predictor.setLearningRate(lr),
      0.001,
      0.1
    )
  );
  // Gain: NE → precision gain (stored for future use by predictor weighting)
  dial.registerGain(
    norepinephrineToPrecisionGain(
      () => { /* precision gain applied via NE channel */ },
      0.5,
      2.0
    )
  );

  // --- Stage 8: Narrative Self ---
  const narrativeSelf: NarrativeSelf<number> = createNarrativeSelf<number>({
    traceSource: () => buffer.traces(),
    segmentation: temporalSegmentation<number>(
      5,
      (contents) => contents.reduce((a, b) => a + b, 0) / contents.length
    ),
    editorial: recencyEditorial<number>(0.9),
    coherence: tagCoherence<number>(),
  });

  // --- Stage 9: Counterfactual Engine ---
  const cfEngine: CounterfactualEngine<number> = createCounterfactualEngine<number>({
    simulator: predictiveLayerAsSimulator(predictor),
    generators: [
      stochasticGenerator<number>(
        (actual, breadth) => ({
          variable: 'priority',
          apply: (v: number) => v + (Math.random() - 0.5) * 30 * Math.max(0.1, breadth),
        }),
        3
      ),
    ],
    evaluator: absoluteContrast(),
    maxScenarios: 5,
  });

  // --- Stage 10: Intentional Stance Adapter ---
  let lastOutputScore = 50;

  const stanceAdapter: IntentionalStanceAdapter<number> =
    createIntentionalStanceAdapter<number>({
      tap: { observe: () => lastOutputScore },
      beliefStrategy: trendBelief<number>(
        10,
        (vals) => vals.reduce((a, b) => a + b, 0) / vals.length
      ),
      desireStrategy: errorMinimizationDesire<number>(
        (obs) => Math.abs(obs - 50)
      ),
      rationalizer: linearRationalizer<number>(
        (b, d, s) => b + (d - b) * s,
        0.3
      ),
      accuracy: (pred, actual) =>
        1 - Math.min(1, Math.abs(pred - actual) / 100),
      demotionThreshold: 0.5,
      windowSize: 10,
    });

  // --- Wire modulation targets (closes the feedback loop) ---

  // Observer → Dial bridge (replaces ad-hoc predictor and repertoire callbacks)
  observer.registerModulationTarget('neuromodulatory-dial', {
    onModulation() {
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.2,
        mode: 'phasic',
        source: 'observer-divergence',
      });
      dial.drive({
        channel: 'acetylcholine',
        magnitude: -0.1,
        mode: 'phasic',
        source: 'observer-divergence',
      });
      dialDriveCount += 2;
      modulationCount++;
    },
  });

  // Repertoire modulation: nudge member weights toward equality when
  // divergence is high (increase diversity).
  observer.registerModulationTarget('repertoire', {
    onModulation() {
      for (const [id, weight] of memberWeightMultipliers) {
        const nudged = weight + (1.0 - weight) * 0.1;
        memberWeightMultipliers.set(id, nudged);
      }
      modulationCount++;
    },
  });

  // --- Wire GW subscribers ---

  // Buffer encoder specialist: stores broadcasts in memory
  const bufferEncoder: Specialist<number> = {
    propose: () => null,
    receive(broadcast: Broadcast<number>): void {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
  workspace.subscribe('memory-buffer', bufferEncoder);
  subscriberCount++;

  // Predictor specialist: trains hierarchy from broadcasts
  const predictorSpecialist: Specialist<number> = {
    propose: () => null,
    receive(broadcast: Broadcast<number>): void {
      hierarchy.process(broadcast.content);
    },
  };
  workspace.subscribe('predictor', predictorSpecialist);
  subscriberCount++;

  // --- Mutable stage state for visualization ---
  let lastRepertoireState: RepertoireStageState = {
    members: [],
    aggregateScore: 0,
    disagreement: 0,
  };
  let lastPandemoniumState: PandemoniumStageState = {
    bids: [],
    winnerOutput: null,
  };
  let lastWorkspaceState: WorkspaceStageState = {
    lastBroadcast: null,
    subscriberCount,
  };
  let lastMemoryState: MemoryStageState = {
    bufferSize: 0,
    bufferCapacity: 50,
    recentTraces: [],
    lastReplaySize: 0,
  };
  let lastPredictorState: PredictorStageState = {
    prediction: 0,
    actual: 0,
    error: 0,
    bias: 0,
    learningRate: 0.05,
  };
  let lastObserverState: ObserverStageState = {
    divergenceCount: 0,
    avgMagnitude: 0,
    lastModulation: null,
    modulationCount: 0,
    reportsCount: 0,
    observationsCount: 0,
  };
  let lastDialState: DialStageState = {
    channels: Object.fromEntries(
      CHANNELS.map((ch) => [ch, { tonic: dial.state[ch].tonic, phasic: 0, effective: dial.state[ch].effective }])
    ),
    lastDriveCount: 0,
    tickCount: 0,
  };
  let lastNarrativeState: NarrativeStageState = {
    episodeCount: 0,
    totalSalience: 0,
    coherence: 1,
    reconstructedAt: null,
  };
  let lastCounterfactualState: CounterfactualStageState = {
    scenarioCount: 0,
    topContrastiveValue: 0,
    outcomes: [],
  };
  let lastStanceState: StanceStageState = {
    currentStance: 'intentional',
    accuracy: 1,
    belief: 50,
    beliefConfidence: 0,
    desire: 50,
    desireStrength: 0,
    prediction: 50,
  };
  let lastCfOutcomes: CounterfactualOutcome<number>[] = [];

  function refreshObserverState(): void {
    const divergences = observer.observe();
    const avgMag =
      divergences.length > 0
        ? divergences.reduce(
            (sum: number, d: { magnitude: number }) => sum + d.magnitude,
            0
          ) / divergences.length
        : 0;
    lastObserverState = {
      divergenceCount: divergences.length,
      avgMagnitude: avgMag,
      lastModulation:
        divergences.length > 0 ? divergences[0].magnitude : null,
      modulationCount,
      reportsCount: observer.reports().length,
      observationsCount: observer.observations().length,
    };
  }

  function refreshDialState(): void {
    lastDialState = {
      channels: Object.fromEntries(
        CHANNELS.map((ch) => [
          ch,
          {
            tonic: dial.state[ch].tonic,
            phasic: dial.state[ch].phasic,
            effective: dial.state[ch].effective,
          },
        ])
      ),
      lastDriveCount: dialDriveCount,
      tickCount: dialTickCount,
    };
  }

  // Track event outcomes for feedback
  const eventOutcomes = new Map<
    string,
    { score: number; confidence: number; memberOutputs: Array<{ id: string; output: number }> }
  >();
  let observerTimestamp = 0;

  function process(event: NotificationEvent): TriagedNotification {
    const trace: PipelineStageSnapshot[] = [];

    // --- Stage 1: Repertoire cross-check ---
    const crossCheckResult: CrossCheckResult<number> =
      repertoire.crossCheck(event);
    const memberContributions = members.map((m) => {
      const c = m.contribute(event);
      return { id: m.id, output: c.output, weight: c.weight };
    });

    lastRepertoireState = {
      members: memberContributions,
      aggregateScore: crossCheckResult.output,
      disagreement: crossCheckResult.disagreement,
    };

    trace.push({
      stage: 'repertoire',
      input: { channel: event.channel, urgency: event.rawUrgency },
      output: crossCheckResult.output,
      metadata: {
        disagreement: crossCheckResult.disagreement,
        contributors: crossCheckResult.contributors,
      },
    });

    // --- Stage 2: Pandemonium competition ---
    const bids: Bid<number>[] = pandemonium.compete(event);

    // Recover labels: get raw (unsorted) bids from each demon, match by output+strength
    const rawBids = demons.map((d, i) => ({
      ...d.evaluate(event),
      label: demonLabels[i],
    }));
    const labelledBids = bids.map((b) => {
      const match = rawBids.find(
        (r) => r.output === b.output && r.strength === b.strength
      );
      return { label: match?.label ?? '?', output: b.output, strength: b.strength };
    });

    lastPandemoniumState = {
      bids: labelledBids,
      winnerOutput: bids.length > 0 ? bids[0].output : null,
    };

    trace.push({
      stage: 'pandemonium',
      input: crossCheckResult.output,
      output: bids.map((b) => b.output),
      metadata: { bidCount: bids.length },
    });

    // --- Stage 3: Global Workspace broadcast ---
    // Submit the highest bid as a broadcast
    if (bids.length > 0) {
      const topBid = bids[0];
      workspace.submit({
        content: topBid.output,
        source: 'pandemonium',
        salience: topBid.strength,
      });
    }
    const winner = workspace.ignite();

    lastWorkspaceState = {
      lastBroadcast: winner
        ? {
            content: winner.content,
            source: winner.source,
            salience: winner.salience,
          }
        : null,
      subscriberCount,
    };

    trace.push({
      stage: 'workspace',
      input: bids.length > 0 ? bids[0].output : null,
      output: winner?.content ?? null,
      metadata: { ignited: winner !== null },
    });

    // --- Stage 4: Memory buffer state (encoding happened via subscriber) ---
    const traces = buffer.traces();
    lastMemoryState = {
      bufferSize: buffer.size,
      bufferCapacity: buffer.capacity,
      recentTraces: traces.slice(-5).map((t: { content: number }) => t.content),
      lastReplaySize: 0,
    };

    trace.push({
      stage: 'memory',
      input: winner?.content ?? null,
      output: buffer.size,
      metadata: { capacity: buffer.capacity, fillRatio: buffer.size / buffer.capacity },
    });

    // --- Stage 5: Predictive loop ---
    const priorityScore = winner?.content ?? crossCheckResult.output;
    const predictedScore = predictor.predict(priorityScore);
    const predState = predictor.getState();

    lastPredictorState = {
      prediction: predictedScore,
      actual: priorityScore,
      error: predState.lastError,
      bias: predState.bias,
      learningRate: predState.learningRate,
    };

    trace.push({
      stage: 'predictor',
      input: priorityScore,
      output: predictedScore,
      metadata: { bias: predState.bias, error: predState.lastError },
    });

    // --- Stage 6: Counterfactual Engine ---
    const cfContext = {
      recentErrors: [predState.lastError],
      recentDivergences: [lastObserverState.avgMagnitude],
      narrativeEpisodes: narrativeSelf.currentState?.trajectory ?? [],
      explorationBreadth: dial.state.dopamine.effective,
    };
    const cfOutcomes = cfEngine.evaluate(priorityScore, cfContext);
    lastCfOutcomes = cfOutcomes;

    lastCounterfactualState = {
      scenarioCount: cfOutcomes.length,
      topContrastiveValue: cfOutcomes.length > 0 ? cfOutcomes[0].contrastiveValue : 0,
      outcomes: cfOutcomes.map((o) => ({
        hypothetical: o.scenario.hypothetical,
        simulated: o.simulatedOutcome,
        contrastiveValue: o.contrastiveValue,
      })),
    };

    trace.push({
      stage: 'counterfactual',
      input: priorityScore,
      output: cfOutcomes.length,
      metadata: {
        topContrast: cfOutcomes.length > 0 ? cfOutcomes[0].contrastiveValue : 0,
        explorationBreadth: cfContext.explorationBreadth,
      },
    });

    // --- Stage 7: Observer ---
    const confidence = 1 - Math.min(1, crossCheckResult.disagreement / 1000);

    observer.collectReport({
      content: priorityScore,
      source: 'pipeline',
      timestamp: observerTimestamp,
      confidence,
    });

    observer.collectObservation({
      content: predictedScore,
      probe: 'predictor-output',
      timestamp: observerTimestamp,
    });

    const divergences = observer.observe();
    observerTimestamp++;

    const avgMag =
      divergences.length > 0
        ? divergences.reduce((sum: number, d: { magnitude: number }) => sum + d.magnitude, 0) /
          divergences.length
        : 0;

    lastObserverState = {
      divergenceCount: divergences.length,
      avgMagnitude: avgMag,
      lastModulation: divergences.length > 0 ? divergences[0].magnitude : null,
      modulationCount,
      reportsCount: observer.reports().length,
      observationsCount: observer.observations().length,
    };

    trace.push({
      stage: 'observer',
      input: { reported: priorityScore, observed: predictedScore },
      output: divergences.length,
      metadata: { avgMagnitude: avgMag, confidence },
    });

    // --- Stage 8: Dial tick ---
    dial.tick();
    dialTickCount++;
    refreshDialState();

    trace.push({
      stage: 'dial',
      input: { modulationCount, divergences: divergences.length },
      output: Object.fromEntries(
        CHANNELS.map((ch) => [ch, dial.state[ch].effective])
      ),
      metadata: {
        driveCount: dialDriveCount,
        tickCount: dialTickCount,
      },
    });

    // --- Stage 9: Narrative (lightweight — full reconstruction is in consolidate) ---
    // We record trace entry but only show cached state; reconstruction happens offline
    trace.push({
      stage: 'narrative',
      input: lastNarrativeState.episodeCount,
      output: lastNarrativeState.coherence,
      metadata: {
        totalSalience: lastNarrativeState.totalSalience,
        reconstructedAt: lastNarrativeState.reconstructedAt,
      },
    });

    // --- Stage 10: Intentional Stance ---
    const clampedScore = Math.max(0, Math.min(100, priorityScore));
    lastOutputScore = clampedScore;

    const interpretation = stanceAdapter.interpret();
    const stanceAccuracy = stanceAdapter.scorePrediction(clampedScore);

    // Stance demotion → NE phasic burst
    if (stanceAdapter.currentStance() !== 'intentional') {
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.15,
        mode: 'phasic',
        source: 'stance-demotion',
      });
      dialDriveCount++;
    }

    // Stance self-report → Observer
    const stanceReport = stanceAsSelfReport(stanceAdapter);
    observer.collectReport({
      content: stanceReport.content * 100, // scale to 0-100
      source: stanceReport.source,
      timestamp: observerTimestamp,
      confidence: stanceReport.confidence,
    });

    lastStanceState = {
      currentStance: stanceAdapter.currentStance(),
      accuracy: stanceAccuracy,
      belief: interpretation.belief.content,
      beliefConfidence: interpretation.belief.confidence,
      desire: interpretation.desire.content,
      desireStrength: interpretation.desire.strength,
      prediction: interpretation.prediction.prediction,
    };

    trace.push({
      stage: 'stance',
      input: clampedScore,
      output: stanceAdapter.currentStance(),
      metadata: {
        accuracy: stanceAccuracy,
        belief: interpretation.belief.content,
        desire: interpretation.desire.content,
      },
    });

    // --- Map score to action (sensitivity-adjusted thresholds) ---
    const offset = (sensitivity - 50) * 0.5;
    const alertThreshold = Math.max(0, Math.min(100, 75 - offset));
    const queueThreshold = Math.max(0, Math.min(100, 45 - offset));
    const archiveThreshold = Math.max(0, Math.min(100, 20 - offset));
    let action: TriagedNotification['action'];
    if (clampedScore >= alertThreshold) action = 'alert';
    else if (clampedScore >= queueThreshold) action = 'queue';
    else if (clampedScore >= archiveThreshold) action = 'archive';
    else action = 'dismiss';

    // Track for feedback (include per-member outputs for directed weight adjustment)
    eventOutcomes.set(event.id, {
      score: clampedScore,
      confidence,
      memberOutputs: memberContributions.map(m => ({ id: m.id, output: m.output })),
    });

    return {
      event,
      priorityScore: clampedScore,
      action,
      confidence,
      pipelineTrace: trace,
    };
  }

  function consolidate(): void {
    const prevSize = buffer.size;
    consolidation.cycle();
    lastMemoryState = {
      ...lastMemoryState,
      bufferSize: buffer.size,
      lastReplaySize: Math.min(prevSize, 5),
    };

    // Narrative reconstruction during consolidate() only (offline, matches DMN activation)
    const narrativeState = narrativeSelf.reconstruct();
    lastNarrativeState = {
      episodeCount: narrativeState.trajectory.length,
      totalSalience: narrativeState.totalSalience,
      coherence: narrativeState.coherence,
      reconstructedAt: narrativeState.reconstructedAt,
    };

    // Narrative → Observer bridge
    const narrativeReport = narrativeAsSelfReport(narrativeSelf);
    if (narrativeReport) {
      observer.collectReport(narrativeReport);
    }

    // Narrative coherence → Dial 5-HT (high coherence = patience)
    dial.drive({
      channel: 'serotonin',
      magnitude: (narrativeState.coherence - 0.5) * 0.1,
      mode: 'tonic',
      source: 'narrative-coherence',
    });
    dialDriveCount++;
    refreshDialState();
  }

  function feedbackEngage(eventId: string): void {
    const outcome = eventOutcomes.get(eventId);
    if (!outcome) return;

    const ts = observerTimestamp++;

    // Self-report: the pipeline's priority assessment for this event
    observer.collectReport({
      content: outcome.score,
      source: 'pipeline-feedback',
      timestamp: ts,
      confidence: outcome.confidence,
    });

    // Observation: user engagement implies the item was actually valuable.
    observer.collectObservation({
      content: 100,
      probe: 'user-feedback-engage',
      timestamp: ts,
    });

    // Feedback → Dial DA bridge (positive feedback = DA burst)
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.15,
      mode: 'phasic',
      source: 'user-feedback-engage',
    });
    dialDriveCount++;

    // --- Phase 2: Corrective learning ---

    // ACh boost: increase learning rate during active correction
    dial.drive({
      channel: 'acetylcholine',
      magnitude: 0.15,
      mode: 'phasic',
      source: 'feedback-plasticity',
    });
    dialDriveCount++;

    // Direct predictor correction: user says this is worth 100
    const engageError = predictor.computeError(outcome.score, 100);
    predictor.update(engageError);

    // Directed weight adjustment: favor members closest to user's target
    for (const { id, output } of outcome.memberOutputs) {
      const memberError = Math.abs(output - 100) / 100; // 0–1 normalized
      const adjustment = (0.5 - memberError) * 0.2;     // Range: [-0.1, +0.1]
      const current = memberWeightMultipliers.get(id) ?? 1.0;
      memberWeightMultipliers.set(id, Math.max(0.1, Math.min(3.0, current + adjustment)));
    }

    // Refresh predictor state after correction
    const engagePredState = predictor.getState();
    lastPredictorState = {
      prediction: engagePredState.lastPrediction,
      actual: engagePredState.lastPrediction,
      error: engagePredState.lastError,
      bias: engagePredState.bias,
      learningRate: engagePredState.learningRate,
    };

    refreshObserverState();
    refreshDialState();
  }

  function feedbackDismiss(eventId: string): void {
    const outcome = eventOutcomes.get(eventId);
    if (!outcome) return;

    const ts = observerTimestamp++;

    // Self-report: the pipeline's priority assessment for this event
    observer.collectReport({
      content: outcome.score,
      source: 'pipeline-feedback',
      timestamp: ts,
      confidence: outcome.confidence,
    });

    // Observation: user dismissal implies the item was not valuable.
    observer.collectObservation({
      content: 0,
      probe: 'user-feedback-dismiss',
      timestamp: ts,
    });

    // Feedback → Dial DA bridge (negative feedback = DA dip)
    dial.drive({
      channel: 'dopamine',
      magnitude: -0.1,
      mode: 'phasic',
      source: 'user-feedback-dismiss',
    });
    dialDriveCount++;

    // --- Phase 2: Corrective learning ---

    // ACh boost: increase learning rate during active correction
    dial.drive({
      channel: 'acetylcholine',
      magnitude: 0.15,
      mode: 'phasic',
      source: 'feedback-plasticity',
    });
    dialDriveCount++;

    // Direct predictor correction: user says this is worth 0
    const dismissError = predictor.computeError(outcome.score, 0);
    predictor.update(dismissError);

    // Directed weight adjustment: favor members closest to user's target
    for (const { id, output } of outcome.memberOutputs) {
      const memberError = Math.abs(output - 0) / 100; // 0–1 normalized
      const adjustment = (0.5 - memberError) * 0.2;   // Range: [-0.1, +0.1]
      const current = memberWeightMultipliers.get(id) ?? 1.0;
      memberWeightMultipliers.set(id, Math.max(0.1, Math.min(3.0, current + adjustment)));
    }

    // Refresh predictor state after correction
    const dismissPredState = predictor.getState();
    lastPredictorState = {
      prediction: dismissPredState.lastPrediction,
      actual: dismissPredState.lastPrediction,
      error: dismissPredState.lastError,
      bias: dismissPredState.bias,
      learningRate: dismissPredState.learningRate,
    };

    refreshObserverState();
    refreshDialState();
  }

  function getStageStates(): StageStates {
    return {
      repertoire: lastRepertoireState,
      pandemonium: lastPandemoniumState,
      workspace: lastWorkspaceState,
      memory: lastMemoryState,
      predictor: lastPredictorState,
      observer: lastObserverState,
      dial: lastDialState,
      narrative: lastNarrativeState,
      counterfactual: lastCounterfactualState,
      stance: lastStanceState,
    };
  }

  function setSensitivity(value: number): void {
    sensitivity = Math.max(0, Math.min(100, value));
  }

  function getNarrative() {
    const state = narrativeSelf.currentState;
    if (!state) return null;
    return {
      episodeCount: state.trajectory.length,
      coherence: state.coherence,
      totalSalience: state.totalSalience,
    };
  }

  function getLastCounterfactuals() {
    return lastCfOutcomes;
  }

  function getStanceInterpretation() {
    return {
      stance: stanceAdapter.currentStance(),
      accuracy: stanceAdapter.lastAccuracy(),
      belief: lastStanceState.belief,
      desire: lastStanceState.desire,
    };
  }

  function driveChannel(channel: string, magnitude: number, source: string): void {
    if (CHANNELS.includes(channel as ModulatorChannel)) {
      dial.drive({
        channel: channel as ModulatorChannel,
        magnitude,
        mode: 'phasic',
        source,
      });
      dialDriveCount++;
    }
  }

  return {
    process,
    consolidate,
    feedbackEngage,
    feedbackDismiss,
    getStageStates,
    setSensitivity,
    getNarrative,
    getLastCounterfactuals,
    getStanceInterpretation,
    driveChannel,
  };
}
