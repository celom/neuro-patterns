import {
  createPredictiveHierarchy,
  type PredictiveLayer,
  type PredictiveHierarchy,
} from './predictive-loop.js';
import {
  createPandemonium,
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
  type RepertoireMember,
  type Repertoire,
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
  _resetEpisodeCounter,
  type NarrativeSelf,
} from './narrative-self.js';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  absoluteContrast,
  outcomesAsTraces,
  type CounterfactualEngine,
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
// Shared helpers (reused from use-case-student-assistant.spec.ts)
// ---------------------------------------------------------------------------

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
        const signal = Math.max(0, 100 - student.responseTime);
        return { output: signal, weight: 0.3, memberId: 'response-time' };
      },
    },
    {
      id: 'engagement',
      contribute() {
        const signal = Math.min(100, student.sessionCount * 10);
        return { output: signal, weight: 0.1, memberId: 'engagement' };
      },
    },
  ];
}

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

// ---------------------------------------------------------------------------
// Evolving system — all 11 patterns wired once
// ---------------------------------------------------------------------------

interface EvolvingAssistantSystem {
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
  repertoire: Repertoire<number, number>;
  narrative: NarrativeSelf<number>;
  cfEngine: CounterfactualEngine<number>;
}

function createEvolvingSystem(): EvolvingAssistantSystem {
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
  // Uses a scaled accuracy function so stance remains intentional when
  // predictions are in the right ballpark (within ~30 points)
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
    accuracy: (pred, actual) => 1 / (1 + Math.abs(pred - actual) / 30),
    demotionThreshold: 0.3,
    windowSize: 10,
  });

  // Pattern 7: Repertoire — multi-signal mastery assessment
  const members = createMasteryMembers(student);
  const repertoire = createRepertoire({
    members,
    aggregator: weightedAverageCrossCheck(),
  });

  // Pattern 9: Narrative Self — trace-sourced from buffer
  // maxGap=0 → each trace becomes its own episode for fine-grained trajectory
  const narrative = createNarrativeSelf<number>({
    traceSource: () => buffer.traces(),
    segmentation: temporalSegmentation(0, (cs) => cs[cs.length - 1]),
    editorial: recencyEditorial(0.9),
    coherence: tagCoherence<number>(),
  });

  // Pattern 10: Counterfactual Engine — decoupled simulation via layer
  const sim = predictiveLayerAsSimulator(layer);
  const gen = stochasticGenerator<number>(
    () => ({ variable: 'alt-strategy', apply: (s: number) => s + 20 }),
    5
  );
  const cfEngine = createCounterfactualEngine({
    simulator: sim,
    generators: [gen],
    evaluator: absoluteContrast(),
    maxScenarios: 5,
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
    repertoire,
    narrative,
    cfEngine,
  };
}

/**
 * Enriched assistant tick — exercises 9 of 11 patterns per cycle:
 * 1. Record quiz score + increment session
 * 2. Update mastery via EMA
 * 3. Predict & learn (hierarchy)
 * 4. Compete & broadcast (pandemonium → workspace)
 * 5. Observer-driven modulation (fresh observer → ACh/NE drives)
 * 6. Consolidation replay
 * 7. Dial tick (apply gains + decay + homeostasis)
 * 8. Stance interpretation + scoring
 */
function enrichedTick(sys: EvolvingAssistantSystem, quizScore: number): void {
  // 1. Record
  sys.student.quizScores.push(quizScore);
  sys.student.sessionCount++;

  // 2. Update mastery: exponential moving average
  sys.student.currentMastery =
    0.7 * sys.student.currentMastery + 0.3 * quizScore;

  // 3. Predict & learn
  sys.hierarchy.process(quizScore);

  // 4. Compete & broadcast
  const winners = sys.pandemonium.compete(quizScore);
  for (const bid of winners) {
    sys.workspace.submit({
      content: bid.output,
      source: 'pandemonium',
      salience: bid.strength,
    });
  }
  sys.workspace.ignite();

  // 5. Observer: fresh per-tick to avoid quadratic accumulation
  const pred = sys.layer.predict(quizScore);
  const error = Math.abs(pred - quizScore);
  const monitor = createObserver<number>({
    strategy: absoluteDivergence(100),
    modulationThreshold: 5,
  });
  monitor.registerModulationTarget('dial-ach', {
    onModulation() {
      sys.dial.drive({
        channel: 'acetylcholine',
        magnitude: 0.15,
        mode: 'phasic',
        source: 'observer',
      });
    },
  });
  monitor.registerModulationTarget('dial-ne', {
    onModulation() {
      sys.dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.1,
        mode: 'phasic',
        source: 'observer',
      });
    },
  });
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

  // 6. Consolidation
  sys.consolidation.cycle();

  // 7. Dial tick
  sys.dial.tick();

  // 8. Stance
  sys.stance.interpret();
  sys.stance.scorePrediction(quizScore);
}

// ---------------------------------------------------------------------------
// Tests — temporal evolution across a simulated semester
// ---------------------------------------------------------------------------

describe('Evolving Student Assistant — Temporal Evolution', () => {
  let sys: EvolvingAssistantSystem;
  const allScores: number[] = [];

  // Cross-phase snapshot variables
  let initialPredError: number;
  let initialMastery: number;
  let initialMasteryAssessment: number;
  let phase1Assessment: number;
  let strugglePredError: number;
  let struggleNarrativeEpCount: number;

  beforeAll(() => {
    _resetEpisodeCounter();
    sys = createEvolvingSystem();
  });

  // -----------------------------------------------------------------------
  // Phase 1: Orientation — Diagnostic Quizzes
  // -----------------------------------------------------------------------

  it('begins with an overestimating knowledge model', () => {
    // Layer has +10 bias → overestimates student performance
    initialPredError = Math.abs(sys.layer.predict(50) - 50);
    expect(initialPredError).toBe(10);

    // Empty state baselines
    expect(sys.buffer.size).toBe(0);
    expect(sys.stance.currentStance()).toBe('intentional');

    // Repertoire with no quiz data: quiz avg defaults to 50
    // 50*0.6 + 70*0.3 + 0*0.1 = 30 + 21 + 0 = 51
    const result = sys.repertoire.crossCheck(0);
    expect(result.output).toBeCloseTo(51, 0);
    expect(result.contributors).toBe(3);

    initialMastery = sys.student.currentMastery;
    expect(initialMastery).toBe(50);
    initialMasteryAssessment = result.output;
  });

  it('processes diagnostic quizzes and adjusts the knowledge model', () => {
    const diagnosticScores = [45, 50, 42, 48, 44];
    for (const score of diagnosticScores) {
      enrichedTick(sys, score);
      allScores.push(score);
    }

    expect(sys.student.quizScores).toHaveLength(5);
    expect(sys.student.sessionCount).toBe(5);

    // Mastery shifted toward actual scores via EMA (avg ≈ 45.8 → mastery < 50)
    expect(sys.student.currentMastery).toBeLessThan(50);

    // Buffer accumulated 1 broadcast per tick
    expect(sys.buffer.size).toBe(5);

    // Prediction error improved from initial 10 (model learned from data)
    const currentPredError = Math.abs(sys.layer.predict(46) - 46);
    expect(currentPredError).toBeLessThan(initialPredError);
  });

  it('repertoire reflects the diagnostic data', () => {
    const result = sys.repertoire.crossCheck(0);
    // Quiz avg ≈ 45.8 (w=0.6), responseTime signal=70 (w=0.3), engagement=50 (w=0.1)
    // Engagement boost from 5 sessions outweighs quiz decrease
    expect(result.contributors).toBe(3);
    expect(result.output).toBeGreaterThan(50);
    expect(result.output).toBeLessThan(60);

    phase1Assessment = result.output;
  });

  // -----------------------------------------------------------------------
  // Phase 2: Struggle — Overconfidence & Adaptation
  // -----------------------------------------------------------------------

  it('struggle scores trigger observer-driven modulation', () => {
    const preLR = sys.layer.learningRate;

    const struggleScores = [30, 35, 32, 28, 33, 36, 31, 34];
    for (const score of struggleScores) {
      enrichedTick(sys, score);
      allScores.push(score);
    }

    // Mastery dropped well below 40 (EMA from ~46 with scores averaging ~32)
    expect(sys.student.currentMastery).toBeLessThan(40);

    // Observer-driven ACh modulation changed the learning rate from default
    expect(sys.layer.learningRate).not.toBe(0.1);
    // Learning rate shifted further during this phase
    expect(sys.layer.learningRate).not.toBe(preLR);

    strugglePredError = Math.abs(sys.layer.predict(33) - 33);
  });

  it('detects overconfidence comparing self-report to quiz reality', () => {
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
      content: quizAvg,
      probe: 'quiz-performance',
      timestamp: 0,
    });

    const divergences = observer.detectDivergences();
    expect(divergences).toHaveLength(1);
    // Gap between self-report (70) and quiz avg (~37) exceeds 25
    expect(divergences[0].magnitude).toBeGreaterThan(25);
    // Self-report > observed quiz average = overconfidence
    expect(divergences[0].report.content).toBeGreaterThan(
      divergences[0].observation.content
    );
  });

  it('intentional stance tracks the struggling student beliefs', () => {
    // Scaled accuracy function keeps stance intentional when predictions
    // are in the right ballpark (mastery tracks the score trend)
    expect(sys.stance.currentStance()).toBe('intentional');

    const result = sys.stance.interpret();
    // Belief reflects current mastery (low, well below 50)
    expect(result.belief.content).toBeLessThan(40);
    // Desire strength > 0 (error from target 100 is large → strong attributed desire)
    expect(result.desire.strength).toBeGreaterThan(0);
  });

  // -----------------------------------------------------------------------
  // Phase 3: Consolidation & Reflection
  // -----------------------------------------------------------------------

  it('consolidation replays struggle sessions and reduces prediction error', () => {
    // Run 15 extra consolidation cycles (beyond those in enriched ticks)
    for (let i = 0; i < 15; i++) {
      sys.consolidation.cycle();
    }

    // Prediction error at 33 decreased after additional consolidation
    const postConsolidationError = Math.abs(sys.layer.predict(33) - 33);
    expect(postConsolidationError).toBeLessThan(strugglePredError);

    // Buffer capacity (100) not exceeded
    expect(sys.buffer.size).toBeLessThanOrEqual(100);
  });

  it('counterfactual engine explores alternatives without contaminating the model', () => {
    const predBefore = sys.layer.predict(33);

    const outcomes = sys.cfEngine.evaluate(33, {
      recentErrors: [],
      recentDivergences: [],
      narrativeEpisodes: [],
      explorationBreadth: 0.5,
    });

    // All 5 scenarios generated with positive contrastive value
    expect(outcomes).toHaveLength(5);
    expect(outcomes[0].contrastiveValue).toBeGreaterThan(0);

    // Decoupling invariant: model unchanged after counterfactual reasoning
    expect(sys.layer.predict(33)).toBe(predBefore);

    // Feed outcomes as traces into buffer for potential future consolidation
    const traces = outcomesAsTraces(outcomes, 0.5);
    for (const t of traces) {
      sys.buffer.encode(t.content, t.marker);
    }
  });

  it('narrative captures the struggle arc from accumulated sessions', () => {
    const state = sys.narrative.reconstruct();

    // 13 enriched ticks + 5 CF traces = 18 buffer entries
    // maxGap=0 → each trace is its own episode
    expect(state.trajectory.length).toBeGreaterThan(0);
    expect(state.totalSalience).toBeGreaterThan(0);
    expect(state.coherence).toBeGreaterThanOrEqual(0);
    expect(state.coherence).toBeLessThanOrEqual(1);

    struggleNarrativeEpCount = state.trajectory.length;
  });

  // -----------------------------------------------------------------------
  // Phase 4: Breakthrough — Improving Scores
  // -----------------------------------------------------------------------

  it('improving scores drive prediction convergence and mastery growth', () => {
    const improvingScores = [50, 55, 52, 58, 60, 63, 65, 62, 68, 70];
    for (const score of improvingScores) {
      enrichedTick(sys, score);
      allScores.push(score);
    }

    // Mastery rose from struggle lows (~34) to above 55
    expect(sys.student.currentMastery).toBeGreaterThan(55);

    // Prediction error converged compared to struggle phase
    const currentPredError = Math.abs(sys.layer.predict(60) - 60);
    expect(currentPredError).toBeLessThan(strugglePredError);

    // Repertoire shows growth (quiz avg up, engagement up)
    const result = sys.repertoire.crossCheck(0);
    expect(result.output).toBeGreaterThan(phase1Assessment);
  });

  it('teaching strategy shifts from drill toward worked-examples', () => {
    // At current mastery (~64):
    // drill: max(0, 1 - mastery/80) ≈ 0.19
    // worked-examples: max(0, (mastery-40)/60) ≈ 0.41
    const bids = sys.pandemonium.compete(sys.student.currentMastery);

    const drillBid = bids.find((b) => b.output === 10);
    const workedExBid = bids.find((b) => b.output === 40);

    expect(drillBid).toBeDefined();
    expect(workedExBid).toBeDefined();
    // Worked-examples outcompetes drill at higher mastery
    expect(workedExBid!.strength).toBeGreaterThan(drillBid!.strength);
  });

  it('narrative shows progression from struggle to improvement', () => {
    const state = sys.narrative.reconstruct();

    // More episodes now (10 new enriched ticks added traces)
    expect(state.trajectory.length).toBeGreaterThan(struggleNarrativeEpCount);

    // Recency weighting: latest episode salience > earliest
    const earliest = state.trajectory[0];
    const latest = state.trajectory[state.trajectory.length - 1];
    expect(latest.salience).toBeGreaterThan(earliest.salience);
  });

  // -----------------------------------------------------------------------
  // Phase 5: Final Assessment
  // -----------------------------------------------------------------------

  it('semester-end assessment shows measurable growth across all dimensions', () => {
    // Prediction convergence
    const finalPredError = Math.abs(sys.layer.predict(60) - 60);
    expect(finalPredError).toBeLessThan(initialPredError);

    // Mastery growth
    expect(sys.student.currentMastery).toBeGreaterThan(initialMastery);

    // Multi-signal repertoire growth
    const result = sys.repertoire.crossCheck(0);
    expect(result.output).toBeGreaterThan(initialMasteryAssessment);

    // Rich session history
    expect(sys.buffer.size).toBeGreaterThan(20);

    // Narrative coherence in valid range
    const state = sys.narrative.reconstruct();
    expect(state.coherence).toBeGreaterThanOrEqual(0);
    expect(state.coherence).toBeLessThanOrEqual(1);

    // Stance stayed intentional throughout (predictions were reasonable)
    expect(sys.stance.currentStance()).toBe('intentional');
  });

  it('modulated system outperforms an unmodulated control over the same score sequence', () => {
    // --- Control: predict + buffer + consolidate (no observer/dial) ---
    const controlLayer = createStudentKnowledgePredictor(10);
    const controlHierarchy = createPredictiveHierarchy([controlLayer]);
    const controlBuffer = createExperienceBuffer<number>(100);
    const controlTarget = createPredictiveConsolidationTarget(controlHierarchy);
    const controlConsolidation = createConsolidationLoop(
      controlBuffer,
      sequentialReplay(10),
      controlTarget
    );

    for (const score of allScores) {
      controlHierarchy.process(score);
      controlBuffer.encode(score, 1);
      controlConsolidation.cycle();
    }

    const controlFinalError = Math.abs(controlLayer.predict(60) - 60);

    // --- Modulated: same scores + per-tick observer + ACh drive + dial ---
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

    for (const score of allScores) {
      modHierarchy.process(score);
      modBuffer.encode(score, 1);
      modConsolidation.cycle();

      // Fresh observer per tick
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

    const modulatedFinalError = Math.abs(modLayer.predict(60) - 60);

    // Learning rate was changed by ACh modulation
    expect(modLayer.learningRate).not.toBe(0.1);
    // Modulated system converges better than unmodulated control
    expect(modulatedFinalError).toBeLessThan(controlFinalError);
  });
});
