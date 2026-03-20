import {
  createPredictiveHierarchy,
  type PredictiveLayer,
  type PredictiveHierarchy,
} from './predictive-loop.js';
import {
  createPandemonium,
  winnerTakeAll,
  softmax,
  type Demon,
  type Bid,
  type Pandemonium,
} from './pandemonium.js';
import {
  createWorkspace,
  type Specialist,
  type Broadcast,
  type Workspace,
} from './global-workspace.js';
import {
  createExperienceBuffer,
  createConsolidationLoop,
  prioritizedReplay,
  sequentialReplay,
  type ConsolidationTarget,
  type ExperienceBuffer,
  type ConsolidationLoop,
  type Trace,
} from './memory-consolidation.js';
import {
  createObserver,
  absoluteDivergence,
} from './heterophenomenological-observer.js';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  memberAsDemon,
  type RepertoireMember,
} from './adaptive-repertoire.js';
import {
  createDialController,
  createDefaultDialConfig,
  dopamineToPandemoniumTemperature,
  norepinephrineToPrecisionGain,
  acetylcholineToLearningRate,
  serotoninToTemporalWindow,
} from './neuromodulatory-dial.js';
import {
  createNarrativeSelf,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  narrativeAsSelfReport,
  _resetEpisodeCounter,
} from './narrative-self.js';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  absoluteContrast,
  outcomesAsTraces,
} from './counterfactual-engine.js';
import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
  errorMinimizationDesire,
  linearRationalizer,
  type BehaviorTap,
  type IntentionalStanceAdapter,
} from './intentional-stance.js';

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

/** Mutable state container for the student being tutored. */
interface StudentState {
  currentMastery: number;
  quizScores: number[];
  responseTime: number;
  selfReportedUnderstanding: number;
  sessionCount: number;
}

function createStudentState(): StudentState {
  return {
    currentMastery: 50,
    quizScores: [],
    responseTime: 30,
    selfReportedUnderstanding: 70,
    sessionCount: 0,
  };
}

/**
 * Predictive layer with learnable bias representing the student knowledge
 * model. The layer predicts quiz scores from context; bias starts positive
 * (overestimates the student). Exposes mutable learningRate for ACh modulation.
 */
function createStudentKnowledgePredictor(
  bias: number
): PredictiveLayer<number> & { learningRate: number } {
  let currentBias = bias;
  const layer = {
    learningRate: 0.1,
    predict(context: number): number {
      return context + currentBias;
    },
    computeError(prediction: number, actual: number): number {
      return actual - prediction;
    },
    update(error: number): void {
      currentBias += error * layer.learningRate;
    },
  };
  return layer;
}

/**
 * Four teaching strategy demons that compete to select the best approach.
 * Each demon's strength depends on the student's current mastery.
 */
function createTeachingDemons(
  student: StudentState
): Demon<number, number>[] {
  return [
    {
      // Drill: most effective at low mastery
      evaluate(): Bid<number> {
        const effectiveness = Math.max(0, 1 - student.currentMastery / 80);
        return { output: 10, strength: effectiveness };
      },
    },
    {
      // Explain: moderate effectiveness across the board
      evaluate(): Bid<number> {
        return { output: 20, strength: 0.5 };
      },
    },
    {
      // Visual: effective in mid-range mastery
      evaluate(): Bid<number> {
        const effectiveness =
          1 - Math.abs(student.currentMastery - 50) / 50;
        return { output: 30, strength: Math.max(0, effectiveness) };
      },
    },
    {
      // Worked examples: good when close to understanding
      evaluate(): Bid<number> {
        const effectiveness = Math.max(
          0,
          (student.currentMastery - 40) / 60
        );
        return { output: 40, strength: effectiveness };
      },
    },
  ];
}

/**
 * Three repertoire members for multi-signal mastery assessment.
 * Each extracts a different signal from the student state.
 */
function createMasteryMembers(
  student: StudentState
): RepertoireMember<number, number>[] {
  return [
    {
      id: 'quiz-signal',
      contribute() {
        const avg =
          student.quizScores.length > 0
            ? student.quizScores.reduce((a, b) => a + b, 0) /
              student.quizScores.length
            : 50;
        return { output: avg, weight: 0.6, memberId: 'quiz-signal' };
      },
    },
    {
      id: 'response-time',
      contribute() {
        // Lower response time → higher mastery signal
        const signal = Math.max(0, 100 - student.responseTime);
        return { output: signal, weight: 0.3, memberId: 'response-time' };
      },
    },
    {
      id: 'engagement',
      contribute() {
        // Engagement correlated with session count (up to 100)
        const signal = Math.min(100, student.sessionCount * 10);
        return { output: signal, weight: 0.1, memberId: 'engagement' };
      },
    },
  ];
}

/** Specialist that encodes every GW broadcast into the experience buffer. */
function createBufferEncoderSpecialist(
  buffer: ExperienceBuffer<number>
): Specialist<number> {
  return {
    propose(): Broadcast<number> | null {
      return null;
    },
    receive(broadcast: Broadcast<number>): void {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
}

/** Specialist that tracks broadcasts for assertion purposes. */
function createTrackingSpecialist(): Specialist<number> & {
  received: Broadcast<number>[];
} {
  const received: Broadcast<number>[] = [];
  return {
    received,
    propose(): Broadcast<number> | null {
      return null;
    },
    receive(broadcast: Broadcast<number>): void {
      received.push(broadcast);
    },
  };
}

/** Consolidation target that feeds replayed values through the hierarchy. */
function createPredictiveConsolidationTarget(
  hierarchy: PredictiveHierarchy<number>
): ConsolidationTarget<number> {
  return {
    consolidate(batch: Trace<number>[]): void {
      for (const t of batch) {
        hierarchy.process(t.content);
      }
    },
  };
}

interface AssistantSystem {
  student: StudentState;
  layer: PredictiveLayer<number> & { learningRate: number };
  hierarchy: PredictiveHierarchy<number>;
  pandemonium: Pandemonium<number, number>;
  workspace: Workspace<number>;
  buffer: ExperienceBuffer<number>;
  consolidation: ConsolidationLoop<number>;
  tracker: Specialist<number> & { received: Broadcast<number>[] };
  dial: ReturnType<typeof createDialController>;
  strategyTemperature: { value: number };
  precision: { value: number };
  temporalWindow: { value: number };
  stance: IntentionalStanceAdapter<number>;
}

/**
 * Wire all 11 patterns into a cohesive student assistant system.
 */
function createAssistantSystem(): AssistantSystem {
  const student = createStudentState();

  // Pattern 2: Predictive Loop — student knowledge model
  const layer = createStudentKnowledgePredictor(10); // +10 bias = overestimates
  const hierarchy = createPredictiveHierarchy([layer]);

  // Pattern 3: Pandemonium — teaching strategy selector
  const demons = createTeachingDemons(student);
  const pandemonium = createPandemonium(demons, softmax(1.0));

  // Pattern 4: Global Workspace — action broadcast
  const workspace = createWorkspace<number>();
  const buffer = createExperienceBuffer<number>(100);
  const encoder = createBufferEncoderSpecialist(buffer);
  const tracker = createTrackingSpecialist();
  workspace.subscribe('encoder', encoder);
  workspace.subscribe('tracker', tracker);

  // Pattern 5: Memory Consolidation — session buffer
  const target = createPredictiveConsolidationTarget(hierarchy);
  const consolidation = createConsolidationLoop(
    buffer,
    prioritizedReplay(10),
    target
  );

  // Pattern 8: Neuromodulatory Dial — adaptive pacing
  const strategyTemperature = { value: 1.0 };
  const precision = { value: 0 };
  const temporalWindow = { value: 0 };

  const config = createDefaultDialConfig();
  config.gains = [
    dopamineToPandemoniumTemperature(
      (t) => (strategyTemperature.value = t),
      0.1,
      2.0
    ),
    norepinephrineToPrecisionGain(
      (g) => (precision.value = g),
      0.1,
      1.0
    ),
    acetylcholineToLearningRate(
      (lr) => (layer.learningRate = lr),
      0.01,
      0.5
    ),
    serotoninToTemporalWindow(
      (w) => (temporalWindow.value = w),
      10,
      100
    ),
  ];
  const dial = createDialController(config);

  // Pattern 11: Intentional Stance — student intent attribution
  const tap: BehaviorTap<number> = {
    observe: () => student.currentMastery,
  };
  const stance = createIntentionalStanceAdapter({
    tap,
    beliefStrategy: latestOutputBelief<number>(),
    desireStrategy: errorMinimizationDesire<number>(
      (obs) => Math.abs(100 - obs)
    ),
    rationalizer: linearRationalizer<number>(
      (b, d, s) => b + (d - b) * s,
      0.5
    ),
    accuracy: (pred, actual) => 1 / (1 + Math.abs(pred - actual)),
    demotionThreshold: 0.3,
    windowSize: 5,
  });

  return {
    student,
    layer,
    hierarchy,
    pandemonium,
    workspace,
    buffer,
    consolidation,
    tracker,
    dial,
    strategyTemperature,
    precision,
    temporalWindow,
    stance,
  };
}

/**
 * One assistant interaction cycle:
 * record score → process through hierarchy → compete → broadcast → ignite → consolidation → dial tick
 */
function assistantTick(sys: AssistantSystem, quizScore: number): void {
  sys.student.quizScores.push(quizScore);
  sys.student.sessionCount++;

  // Process through predictive hierarchy (trains the model)
  sys.hierarchy.process(quizScore);

  // Teaching strategy competition
  const winners = sys.pandemonium.compete(quizScore);
  for (const bid of winners) {
    sys.workspace.submit({
      content: bid.output,
      source: 'pandemonium',
      salience: bid.strength,
    });
  }

  // Broadcast to all subscribers (encoder + tracker)
  sys.workspace.ignite();

  // Consolidation cycle
  sys.consolidation.cycle();

  // Dial tick (applies all gain functions)
  sys.dial.tick();
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Use case: College Student Assistant', () => {
  let sys: AssistantSystem;

  beforeEach(() => {
    _resetEpisodeCounter();
    sys = createAssistantSystem();
  });

  // -----------------------------------------------------------------------
  // Phase 1: Assessment through the pipeline
  // -----------------------------------------------------------------------

  it('assesses student mastery from multiple signals driven through the pipeline', () => {
    // Drive quiz scores through the full assistant pipeline
    assistantTick(sys, 60);
    assistantTick(sys, 65);
    assistantTick(sys, 70);

    // Now assess mastery using the Repertoire from the real student state
    const members = createMasteryMembers(sys.student);
    const repertoire = createRepertoire({
      members,
      aggregator: weightedAverageCrossCheck(),
    });

    const result = repertoire.crossCheck(0);

    // quiz avg=65 (w=0.6), responseTime signal=70 (w=0.3), engagement=30 (w=0.1)
    // Weighted average: 65*0.6 + 70*0.3 + 30*0.1 = 39+21+3 = 63
    expect(result.output).toBeCloseTo(63, 5);
    expect(result.disagreement).toBeCloseTo(126, 5); // weighted variance
    expect(result.contributors).toBe(3);
  });

  // -----------------------------------------------------------------------
  // Phase 2: Prediction & Strategy Selection
  // -----------------------------------------------------------------------

  it('predicts student performance and selects a teaching strategy', () => {
    // Hierarchy predicts with +10 bias, then updates bias to 9
    // Return value is post-update prediction: 50 + 9 = 59
    const prediction = sys.hierarchy.process(50);
    expect(prediction).toBe(59);

    // Softmax preserves all 4 demon bids with reweighted strengths
    const bids = sys.pandemonium.compete(50);
    expect(bids).toHaveLength(4);

    for (const bid of bids) {
      sys.workspace.submit({
        content: bid.output,
        source: 'pandemonium',
        salience: bid.strength,
      });
    }
    sys.workspace.ignite();

    // Workspace ignite broadcasts exactly 1 (highest salience) to encoder
    expect(sys.buffer.size).toBe(1);
    // Broadcast content is one of the four teaching strategies
    expect([10, 20, 30, 40]).toContain(sys.buffer.traces()[0].content);
  });

  it('broadcasts selected strategy to all workspace subscribers', () => {
    assistantTick(sys, 50);

    // Ignite broadcasts exactly 1 submission to both subscribers
    expect(sys.tracker.received).toHaveLength(1);
    expect(sys.buffer.size).toBe(1);
    // Both received the same strategy content
    expect([10, 20, 30, 40]).toContain(sys.tracker.received[0].content);
    expect(sys.tracker.received[0].content).toBe(sys.buffer.traces()[0].content);
  });

  // -----------------------------------------------------------------------
  // Phase 3: Overconfidence Detection (integration)
  // -----------------------------------------------------------------------

  it('detects overconfidence by comparing self-reported understanding to quiz performance', () => {
    // Drive poor quiz scores through the full pipeline
    const poorScores = [30, 35, 40, 32, 38];
    for (const score of poorScores) {
      assistantTick(sys, score);
    }

    // Observer compares student's self-report (70, default) vs actual quiz average (35)
    const quizAvg =
      sys.student.quizScores.reduce((a, b) => a + b, 0) /
      sys.student.quizScores.length;

    const observer = createObserver<number>({
      strategy: absoluteDivergence(100),
    });

    observer.collectReport({
      content: sys.student.selfReportedUnderstanding, // 70
      source: 'student-self-report',
      timestamp: 0,
      confidence: 0.9,
    });
    observer.collectObservation({
      content: quizAvg, // 35
      probe: 'quiz-performance',
      timestamp: 0,
    });

    const divergences = observer.detectDivergences();
    expect(divergences).toHaveLength(1);
    // |70 - 35| = 35
    expect(divergences[0].magnitude).toBe(35);
    // Self-report (70) > observation (35) = overconfidence
    expect(divergences[0].report.content).toBe(70);
    expect(divergences[0].observation.content).toBe(quizAvg);
  });

  // -----------------------------------------------------------------------
  // Phase 4: Adaptive Modulation (directional assertions)
  // -----------------------------------------------------------------------

  it('modulates teaching pace with directional gain changes when struggles are detected', () => {
    // Initial tick to establish baseline gain outputs
    sys.dial.tick();
    const baselineTemp = sys.strategyTemperature.value;
    const baselinePrecision = sys.precision.value;
    const baselineLR = sys.layer.learningRate;
    const baselineWindow = sys.temporalWindow.value;

    // Drive channels simulating struggle detection:
    // Low DA (uncertainty), high NE (alertness), high ACh (learning), low 5-HT (urgency)
    sys.dial.drive({
      channel: 'dopamine',
      magnitude: -0.2,
      mode: 'phasic',
      source: 'observer',
    });
    sys.dial.drive({
      channel: 'norepinephrine',
      magnitude: 0.3,
      mode: 'phasic',
      source: 'observer',
    });
    sys.dial.drive({
      channel: 'acetylcholine',
      magnitude: 0.3,
      mode: 'phasic',
      source: 'observer',
    });
    sys.dial.drive({
      channel: 'serotonin',
      magnitude: -0.2,
      mode: 'phasic',
      source: 'observer',
    });

    sys.dial.tick();

    // Low DA → high temperature (broader exploration)
    expect(sys.strategyTemperature.value).toBeGreaterThan(baselineTemp);
    // High NE → higher precision (tighter error updating)
    expect(sys.precision.value).toBeGreaterThan(baselinePrecision);
    // High ACh → higher learning rate (more plasticity)
    expect(sys.layer.learningRate).toBeGreaterThan(baselineLR);
    // Low 5-HT → narrower temporal window (focus on recent)
    expect(sys.temporalWindow.value).toBeLessThan(baselineWindow);
  });

  // -----------------------------------------------------------------------
  // Phase 5: Consolidation
  // -----------------------------------------------------------------------

  it('consolidates high-error sessions for focused review via prioritized replay', () => {
    // Encode a mix of high-priority (struggle) and low-priority (easy) traces
    for (let i = 0; i < 20; i++) {
      if (i % 3 === 0) {
        // Struggle sessions: low scores, high priority
        sys.buffer.encode(35, 5);
      } else {
        // Easy sessions: high scores, low priority
        sys.buffer.encode(85, 1);
      }
    }

    // Measure initial prediction error on struggle score
    const initialPred = sys.layer.predict(35);
    const initialError = Math.abs(initialPred - 35);

    // Run 20 consolidation cycles (prioritized replay focuses on struggle traces)
    for (let i = 0; i < 20; i++) {
      sys.consolidation.cycle();
    }

    // Prediction error for struggle scores should decrease
    const finalPred = sys.layer.predict(35);
    const finalError = Math.abs(finalPred - 35);
    expect(finalError).toBeLessThan(initialError);
  });

  // -----------------------------------------------------------------------
  // Phase 6: Narrative
  // -----------------------------------------------------------------------

  it('constructs a learning journey narrative with recency-weighted episodes', () => {
    // Encode 10 traces with uniform priority (isolates recency effect)
    for (let i = 0; i < 10; i++) {
      const score = 40 + i * 4;
      sys.buffer.encode(score, 1);
    }

    // maxGap=0 → each trace becomes its own episode (timestamps are sequential)
    const self = createNarrativeSelf({
      traceSource: () => sys.buffer.traces(),
      segmentation: temporalSegmentation(0, (cs) => cs[cs.length - 1]),
      editorial: recencyEditorial(0.9),
      coherence: tagCoherence(),
    });

    const state = self.reconstruct();

    // Each trace has sequential timestamps (0,1,2,...,9), gap=1 > maxGap=0 → 10 episodes
    expect(state.trajectory).toHaveLength(10);
    // totalSalience = sum of 0.9^k for k=0..9 ≈ 6.51
    expect(state.totalSalience).toBeGreaterThan(6);
    expect(state.totalSalience).toBeLessThan(7);
    // All tags empty → vacuous coherence = 1
    expect(state.coherence).toBe(1);
    // Recency visible: most recent episode's salience > earliest episode's salience
    const first = state.trajectory[0].salience; // 1 * 0.9^9 ≈ 0.39
    const last = state.trajectory[9].salience; // 1 * 0.9^0 = 1.0
    expect(last).toBeGreaterThan(first);
  });

  it('detects narrative confabulation when coherence diverges from quiz reality', () => {
    // Smooth traces → single high-coherence episode
    for (let i = 0; i < 10; i++) {
      sys.buffer.encode(50 + i, 1);
    }

    const self = createNarrativeSelf({
      traceSource: () => sys.buffer.traces(),
      segmentation: temporalSegmentation(10, (cs) => cs[cs.length - 1]),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
    });

    self.reconstruct();
    const report = narrativeAsSelfReport(self)!;
    expect(report).not.toBeNull();
    // Single episode → coherence = 1.0
    expect(report.content).toBe(1);

    // Observer compares narrative coherence claim vs volatile quiz reality
    const observer = createObserver<number>({
      strategy: absoluteDivergence(1_000_000),
    });

    observer.collectReport(report);
    observer.collectObservation({
      content: 0.2,
      probe: 'behavioral-coherence',
      timestamp: report.timestamp,
    });

    const divergences = observer.detectDivergences();
    expect(divergences).toHaveLength(1);
    // |1.0 - 0.2| = 0.8
    expect(divergences[0].magnitude).toBeCloseTo(0.8, 5);
  });

  // -----------------------------------------------------------------------
  // Phase 7: Counterfactuals
  // -----------------------------------------------------------------------

  it('generates counterfactual teaching alternatives while preserving the model', () => {
    // Train hierarchy on some scores
    for (let i = 0; i < 30; i++) {
      sys.hierarchy.process(60);
    }

    // Record prediction before counterfactual reasoning
    const beforePred = sys.layer.predict(60);

    // Create counterfactual engine using the trained layer as simulator
    const sim = predictiveLayerAsSimulator(sys.layer);
    const gen = stochasticGenerator<number>(
      () => ({ variable: 'alt-strategy', apply: (s: number) => s + 20 }),
      5
    );
    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 5,
    });

    // Run counterfactual evaluations
    const outcomes = engine.evaluate(60, {
      recentErrors: [],
      recentDivergences: [],
      narrativeEpisodes: [],
      explorationBreadth: 0.5,
    });

    // All 5 scenarios generated with contrastive value
    expect(outcomes).toHaveLength(5);
    expect(outcomes[0].contrastiveValue).toBeGreaterThan(0);

    // Decoupling invariant: model unchanged
    expect(sys.layer.predict(60)).toBe(beforePred);
  });

  it('feeds counterfactual insights into memory and improves predictions after consolidation', () => {
    const sim = predictiveLayerAsSimulator(sys.layer);
    const gen = stochasticGenerator<number>(
      () => ({ variable: 'cf', apply: (s: number) => s + 30 }),
      3
    );
    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    const outcomes = engine.evaluate(50, {
      recentErrors: [],
      recentDivergences: [],
      narrativeEpisodes: [],
      explorationBreadth: 0.5,
    });

    // Convert outcomes to traces and encode into buffer
    const traces = outcomesAsTraces(outcomes, 0.5);

    // Measure prediction error at the simulated outcome value BEFORE consolidation
    // All outcomes simulate predict(80) = 80+10 = 90
    const cfTarget = outcomes[0].simulatedOutcome;
    const errorBefore = Math.abs(sys.layer.predict(cfTarget) - cfTarget);

    for (const t of traces) {
      sys.buffer.encode(t.content, t.marker);
    }

    // Buffer grew by the number of traces
    expect(sys.buffer.size).toBe(traces.length);

    // Run consolidation — replays the high-contrastive CF traces through hierarchy
    sys.consolidation.cycle();

    // Behavioral assertion: prediction error decreases after consolidation
    const errorAfter = Math.abs(sys.layer.predict(cfTarget) - cfTarget);
    expect(errorAfter).toBeLessThan(errorBefore);
  });

  // -----------------------------------------------------------------------
  // Phase 8: Intentional Stance
  // -----------------------------------------------------------------------

  it('attributes beliefs and desires to the student from behavior', () => {
    const result = sys.stance.interpret();

    // Belief matches current mastery exactly (latestOutputBelief returns observation)
    expect(result.belief.content).toBe(50);
    expect(result.belief.confidence).toBe(1);
    // Desire: errorMinimization with |100-50|=50 → strength = 50/51
    expect(result.desire.content).toBe(50);
    expect(result.desire.strength).toBeCloseTo(50 / 51, 5);
    // Rationalizer: interpolate(50, 50, 0.5) = 50
    expect(result.prediction.prediction).toBe(50);
    expect(result.prediction.stance).toBe('intentional');
    expect(result.prediction.confidence).toBeCloseTo(50 / 51, 5);
  });

  it('demotes stance to physical after sustained prediction failures', () => {
    // Feed wildly varying observations with scoring against opposite values
    // This produces accuracy ≈ 1/81 per cycle, far below threshold 0.3
    // After window fills (5 cycles): first demotion intentional → design
    // After window fills again (5 more cycles): second demotion design → physical
    const wildValues = [10, 90, 5, 95, 10, 90, 5, 95, 10, 90];
    for (const val of wildValues) {
      sys.student.currentMastery = val;
      sys.stance.interpret();
      sys.stance.scorePrediction(100 - val);
    }

    expect(sys.stance.currentStance()).toBe('physical');
  });

  // -----------------------------------------------------------------------
  // Phase 9: Bridge Compositions
  // -----------------------------------------------------------------------

  it('graduates repertoire members into teaching strategy demons via memberAsDemon', () => {
    const members = createMasteryMembers(sys.student);
    sys.student.quizScores = [70, 75, 80];
    sys.student.responseTime = 25;
    sys.student.sessionCount = 5;

    // Convert mastery members to demons
    const demons = members.map(memberAsDemon);

    // Create a new Pandemonium with winnerTakeAll
    const pandemonium = createPandemonium(demons, winnerTakeAll());

    // Compete — the highest-weight member should win
    const bids = pandemonium.compete(0);
    expect(bids).toHaveLength(1);

    // The quiz-signal member has weight 0.6 (highest), so it should win
    expect(bids[0].strength).toBe(0.6);
  });

  // -----------------------------------------------------------------------
  // Phase 10: End-to-End
  // -----------------------------------------------------------------------

  it('runs a full multi-phase learning session with prediction error convergence', () => {
    // Phase 1: Struggle scores (30-45)
    const struggleScores = [30, 35, 40, 32, 45, 38, 42, 33];
    for (const score of struggleScores) {
      assistantTick(sys, score);
    }
    const initialPred = sys.layer.predict(38);
    const initialError = Math.abs(initialPred - 38);

    // Phase 2: Observer detects overconfidence divergence
    const observer = createObserver<number>({
      strategy: absoluteDivergence(100),
      modulationThreshold: 5,
    });
    observer.registerModulationTarget('dial-ach', {
      onModulation() {
        sys.dial.drive({
          channel: 'acetylcholine',
          magnitude: 0.2,
          mode: 'phasic',
          source: 'observer',
        });
      },
    });

    observer.collectReport({
      content: sys.student.selfReportedUnderstanding,
      source: 'student',
      timestamp: 0,
      confidence: 0.9,
    });
    observer.collectObservation({
      content:
        sys.student.quizScores.reduce((a, b) => a + b, 0) /
        sys.student.quizScores.length,
      probe: 'quiz-average',
      timestamp: 0,
    });
    const divergences = observer.observe();
    expect(divergences.length).toBeGreaterThan(0);

    // Phase 3: Dial drives NE+ACh phasic bursts
    sys.dial.drive({
      channel: 'norepinephrine',
      magnitude: 0.3,
      mode: 'phasic',
      source: 'observer',
    });
    sys.dial.tick();

    // Phase 4: Counterfactual engine evaluates alternatives
    const sim = predictiveLayerAsSimulator(sys.layer);
    const gen = stochasticGenerator<number>(
      () => ({
        variable: 'alt-teaching',
        apply: (s: number) => s + 15,
      }),
      3
    );
    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 5,
    });

    const outcomes = engine.evaluate(38, {
      recentErrors: divergences.map((d) => d.magnitude),
      recentDivergences: divergences.map((d) => d.magnitude),
      narrativeEpisodes: [],
      explorationBreadth: 0.5,
    });

    // Feed counterfactual traces back to buffer
    const cfTraces = outcomesAsTraces(outcomes, 0.5);
    for (const t of cfTraces) {
      sys.buffer.encode(t.content, t.marker);
    }

    // Phase 5: Improvement scores (55-75) with consolidation cycles
    const improvedScores = [55, 60, 58, 65, 70, 68, 72, 75];
    for (const score of improvedScores) {
      assistantTick(sys, score);
    }

    // Additional consolidation cycles
    for (let i = 0; i < 20; i++) {
      sys.consolidation.cycle();
    }

    // Phase 6: Narrative reconstruction
    const self = createNarrativeSelf({
      traceSource: () => sys.buffer.traces(),
      segmentation: temporalSegmentation(3, (cs) => cs[cs.length - 1]),
      editorial: recencyEditorial(0.9),
      coherence: tagCoherence(),
    });
    const state = self.reconstruct();
    expect(state.trajectory.length).toBeGreaterThan(0);

    // Core assertion: final prediction error < initial prediction error
    const finalPred = sys.layer.predict(38);
    const finalError = Math.abs(finalPred - 38);
    expect(finalError).toBeLessThan(initialError);
  });

  it('Observer-driven modulation outperforms unmodulated control across a session', () => {
    const scores = [30, 35, 40, 32, 45, 38, 42, 50, 55, 48, 60, 55, 65, 70, 68];

    // --- Control: process + buffer + consolidate (no observer/dial) ---
    const controlLayer = createStudentKnowledgePredictor(10);
    const controlHierarchy = createPredictiveHierarchy([controlLayer]);
    const controlBuffer = createExperienceBuffer<number>(100);
    const controlTarget = createPredictiveConsolidationTarget(controlHierarchy);
    const controlConsolidation = createConsolidationLoop(
      controlBuffer,
      sequentialReplay(10),
      controlTarget
    );

    for (const score of scores) {
      controlHierarchy.process(score);
      controlBuffer.encode(score, 1);
      controlConsolidation.cycle();
    }

    const controlFinalError = Math.abs(controlLayer.predict(50) - 50);

    // --- Modulated: same + per-tick observer divergence + ACh drive + dial tick ---
    const modLayer = createStudentKnowledgePredictor(10);
    const modHierarchy = createPredictiveHierarchy([modLayer]);
    const modBuffer = createExperienceBuffer<number>(100);
    const modTarget = createPredictiveConsolidationTarget(modHierarchy);
    const modConsolidation = createConsolidationLoop(
      modBuffer,
      sequentialReplay(10),
      modTarget
    );

    const modConfig = createDefaultDialConfig();
    modConfig.gains = [
      acetylcholineToLearningRate(
        (lr) => (modLayer.learningRate = lr),
        0.01,
        0.5
      ),
    ];
    const modDial = createDialController(modConfig);

    for (const score of scores) {
      modHierarchy.process(score);
      modBuffer.encode(score, 1);
      modConsolidation.cycle();

      // Fresh observer per tick (avoids quadratic accumulation)
      const monitor = createObserver<number>({
        strategy: absoluteDivergence(100),
        modulationThreshold: 5,
      });
      monitor.registerModulationTarget('dial-ach', {
        onModulation() {
          modDial.drive({
            channel: 'acetylcholine',
            magnitude: 0.15,
            mode: 'phasic',
            source: 'observer',
          });
        },
      });

      const pred = modLayer.predict(score);
      const error = Math.abs(pred - score);
      monitor.collectReport({
        content: error,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });
      monitor.collectObservation({
        content: 0,
        probe: 'convergence-target',
        timestamp: 0,
      });
      monitor.observe();
      modDial.tick();
    }

    const modulatedFinalError = Math.abs(modLayer.predict(50) - 50);

    // Modulation was applied — learning rate was changed from default
    expect(modLayer.learningRate).not.toBe(0.1);
    // Core assertion: modulated final error < control final error
    expect(modulatedFinalError).toBeLessThan(controlFinalError);
  });
});
