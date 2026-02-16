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

export interface StageStates {
  repertoire: RepertoireStageState;
  pandemonium: PandemoniumStageState;
  workspace: WorkspaceStageState;
  memory: MemoryStageState;
  predictor: PredictorStageState;
  observer: ObserverStageState;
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
    consolidate(batch: number[]): void {
      for (const value of batch) {
        hierarchy.process(value);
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

  // --- Wire modulation targets (closes the feedback loop) ---

  // Predictor modulation: dampen learning rate when divergence is high.
  // Proven pattern from composition.spec.ts — prevents oscillation.
  observer.registerModulationTarget('predictor', {
    onModulation() {
      const lr = predictor.getState().learningRate;
      predictor.setLearningRate(lr * 0.85);
      modulationCount++;
    },
  });

  // Repertoire modulation: nudge member weights toward equality when
  // divergence is high (increase diversity). When the system is
  // miscalibrated, equalizing weights prevents any one member from
  // dominating with a wrong heuristic.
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

  // Track event outcomes for feedback
  const eventOutcomes = new Map<
    string,
    { score: number; confidence: number }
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

    // --- Stage 6: Observer ---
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

    // --- Map score to action (sensitivity-adjusted thresholds) ---
    const clampedScore = Math.max(0, Math.min(100, priorityScore));
    const offset = (sensitivity - 50) * 0.5;
    const alertThreshold = Math.max(0, Math.min(100, 75 - offset));
    const queueThreshold = Math.max(0, Math.min(100, 45 - offset));
    const archiveThreshold = Math.max(0, Math.min(100, 20 - offset));
    let action: TriagedNotification['action'];
    if (clampedScore >= alertThreshold) action = 'alert';
    else if (clampedScore >= queueThreshold) action = 'queue';
    else if (clampedScore >= archiveThreshold) action = 'archive';
    else action = 'dismiss';

    // Track for feedback
    eventOutcomes.set(event.id, { score: clampedScore, confidence });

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
    // Map to 0-100 scale: engaged high-priority = correct (100),
    // engaged low-priority = system underestimated (100 — user found it valuable).
    observer.collectObservation({
      content: 100,
      probe: 'user-feedback-engage',
      timestamp: ts,
    });

    refreshObserverState();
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
    // 0 = user found no value — divergence from a high self-report
    // drives modulation.
    observer.collectObservation({
      content: 0,
      probe: 'user-feedback-dismiss',
      timestamp: ts,
    });

    refreshObserverState();
  }

  function getStageStates(): StageStates {
    return {
      repertoire: lastRepertoireState,
      pandemonium: lastPandemoniumState,
      workspace: lastWorkspaceState,
      memory: lastMemoryState,
      predictor: lastPredictorState,
      observer: lastObserverState,
    };
  }

  function setSensitivity(value: number): void {
    sensitivity = Math.max(0, Math.min(100, value));
  }

  return { process, consolidate, feedbackEngage, feedbackDismiss, getStageStates, setSensitivity };
}
