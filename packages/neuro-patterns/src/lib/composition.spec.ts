import {
  createPredictiveHierarchy,
  type PredictiveHierarchy,
  type PredictiveLayer,
} from './predictive-loop.js';
import {
  createPandemonium,
  softmax,
  winnerTakeAll,
  type Demon,
  type Pandemonium,
} from './pandemonium.js';
import {
  createWorkspace,
  type Broadcast,
  type Specialist,
  type Workspace,
} from './global-workspace.js';
import {
  createExperienceBuffer,
  createConsolidationLoop,
  createDurableTarget,
  createGatedTarget,
  prioritizedReplay,
  sequentialReplay,
  uniformReplay,
  windowedReplay,
  type ConsolidationGate,
  type ConsolidationTarget,
  type ExperienceBuffer,
  type ReplayStrategy,
  type Trace,
} from './memory-consolidation.js';
import {
  createObserver,
  absoluteDivergence,
} from './heterophenomenological-observer.js';
import {
  createRepertoire,
  hebbianDiversity,
  repertoireAsDemons,
  weightedAverageCrossCheck,
  type Repertoire,
  type RepertoireMember,
} from './adaptive-repertoire.js';
import {
  createDialController,
  createDefaultDialConfig,
  dopamineToPandemoniumTemperature,
  norepinephrineToPrecisionGain,
  acetylcholineToLearningRate,
  serotoninToTemporalWindow,
  type DialController,
  type GainFunction,
  type ModulatorChannel,
} from './neuromodulatory-dial.js';
import {
  createNarrativeSelf,
  salienceSegmentation,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  narrativeAsSelfReport,
  narrativeAsConsolidationTarget,
  type NarrativeState,
} from './narrative-self.js';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  errorDrivenGenerator,
  divergenceDrivenGenerator,
  narrativeBranchGenerator,
  absoluteContrast,
  outcomesAsTraces,
  type GenerationContext,
} from './counterfactual-engine.js';
import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
  directionalDesire,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
  type BehaviorTap,
} from './intentional-stance.js';
import {
  createAfferentTransducer,
  createDefaultSignalRouter,
  dualRouteDraftStrategy,
  appraisalAsBroadcast,
  appraisalModulatedDemon,
  appraisalToSomaticMarker,
  draftsAsSelfReport,
  attentionGainForDimension,
  type TransductionCheck,
} from './afferent-transducer.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

/**
 * Layer that predicts a learned level whatever the context. Each update
 * moves the level by error × rate × precision. `predict(0)` reads the level.
 */
function createLevelPredictor(level: number, rate = 0.1): PredictiveLayer<number> {
  let current = level;
  return {
    predict: () => current,
    computeError: (prediction, actual) => actual - prediction,
    update(error, precision = 1) {
      current += error * rate * precision;
    },
  };
}

/** Layer that predicts context + offset: a state → outcome model for simulation. */
function createOffsetPredictor(offset: number): PredictiveLayer<number> {
  let current = offset;
  return {
    predict: (context) => context + current,
    computeError: (prediction, actual) => actual - prediction,
    update(error, precision = 1) {
      current += error * 0.1 * precision;
    },
  };
}

/** Size of the model update one sweep on `input` causes in a single-layer hierarchy. */
function sweepUpdate(hierarchy: PredictiveHierarchy<number>, input: number): number {
  const layer = hierarchy.layers[0];
  const before = layer.predict(0);
  hierarchy.process(input);
  return Math.abs(layer.predict(0) - before);
}

/** Specialist that encodes every GW broadcast into the experience buffer. */
function createBufferEncoderSpecialist<T>(
  buffer: ExperienceBuffer<T>
): Specialist<T> {
  return {
    propose(): Broadcast<T> | null {
      return null; // listener only
    },
    receive(broadcast: Broadcast<T>): void {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
}

/** Run the compete → submit → ignite pipeline. */
function competeThenBroadcast(
  workspace: Workspace<number>,
  pandemonium: Pandemonium<number, number>,
  signal: number
): void {
  for (const bid of pandemonium.compete(signal)) {
    workspace.submit({
      content: bid.output,
      source: 'pandemonium',
      salience: bid.strength,
    });
  }
  workspace.ignite();
}

/**
 * Wire Pandemonium → Workspace → Buffer → Consolidation → Predictive Loop.
 * `tick` runs compete → submit → ignite → consolidate.
 */
function createFullPipeline(opts: {
  level: number;
  rate?: number;
  bufferCapacity: number;
  replay: ReplayStrategy<number>;
}) {
  const layer = createLevelPredictor(opts.level, opts.rate);
  const hierarchy = createPredictiveHierarchy([layer]);
  const buffer = createExperienceBuffer<number>(opts.bufferCapacity);
  const consolidation = createConsolidationLoop(buffer, opts.replay, {
    consolidate(batch: Trace<number>[]): void {
      for (const t of batch) {
        hierarchy.process(t.content);
      }
    },
  });
  const workspace = createWorkspace<number>();
  workspace.subscribe('encoder', createBufferEncoderSpecialist(buffer));
  const pandemonium = createPandemonium<number, number>(
    [{ evaluate: (input) => ({ output: input, strength: 1 }) }],
    winnerTakeAll()
  );

  return {
    layer,
    hierarchy,
    consolidation,
    tick(signal: number): void {
      competeThenBroadcast(workspace, pandemonium, signal);
      consolidation.cycle();
    },
  };
}

/** Dial controller with the default dynamics and the given gain functions. */
function createDial(...gains: GainFunction[]): DialController {
  return createDialController({ ...createDefaultDialConfig(), gains });
}

/** Apply one phasic drive and tick. */
function driveAndTick(
  dial: DialController,
  channel: ModulatorChannel,
  magnitude: number
): void {
  dial.drive({ channel, magnitude, mode: 'phasic', source: 'test' });
  dial.tick();
}

/** A hierarchy whose precision the Dial's NE channel sets each tick. */
function createPrecisionModulatedLoop() {
  const hierarchy = createPredictiveHierarchy([createLevelPredictor(0)]);
  const dial = createDial(
    norepinephrineToPrecisionGain(hierarchy.setPrecision, 0.1, 1.0)
  );
  return { hierarchy, dial };
}

/** Repertoire member with a fixed output and contributed weight. */
function member(
  id: string,
  output: number,
  weight: number
): RepertoireMember<number, number> {
  return { id, contribute: () => ({ output, weight, memberId: id }) };
}

/** Hebbian co-activation: 1 when output equals input, falling with distance. */
function closeness(output: number, input: number): number {
  return 1 / (1 + Math.abs(output - input));
}

function weightOf(repertoire: Repertoire<number, number>, id: string): number {
  const weight = repertoire.weights.get(id);
  if (weight === undefined) throw new Error(`no weight for member ${id}`);
  return weight;
}

/** Generation context with no errors, divergences or episodes. */
function emptyContext(explorationBreadth = 0.5): GenerationContext<number> {
  return {
    recentErrors: [],
    recentDivergences: [],
    narrativeEpisodes: [],
    explorationBreadth,
  };
}

/** Deterministic uniform source in [0, 1) (LCG). */
function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const last = (contents: number[]): number => contents[contents.length - 1];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Pattern composition', () => {
  it('data flows from competition through broadcast to buffer', () => {
    // Wire: Pandemonium (two demons) → GW → Buffer
    const pandemonium = createPandemonium<number, number>(
      [
        { evaluate: (input) => ({ output: input, strength: 0.9 }) },
        { evaluate: (input) => ({ output: -input, strength: 0.2 }) },
      ],
      winnerTakeAll()
    );
    const workspace = createWorkspace<number>();
    const buffer = createExperienceBuffer<number>(10);
    workspace.subscribe('encoder', createBufferEncoderSpecialist(buffer));

    competeThenBroadcast(workspace, pandemonium, 42);

    // The winning bid's output is the trace; its strength is the marker
    const traces = buffer.traces();
    expect(traces.map((t) => t.content)).toEqual([42]);
    expect(traces[0].marker.arousal).toBe(0.9);
  });

  it('Workspace compete: specialists propose, the winner reaches the buffer encoder', () => {
    const workspace = createWorkspace<number>();
    const buffer = createExperienceBuffer<number>(10);
    workspace.subscribe('encoder', createBufferEncoderSpecialist(buffer));

    // Each specialist is salient for its own input range
    const heardBySmall: number[] = [];
    workspace.subscribe('small', {
      propose: (input) => ({
        content: input * 2,
        source: 'small',
        salience: input < 10 ? 0.9 : 0.1,
      }),
      receive: (b) => {
        heardBySmall.push(b.content);
      },
    });
    workspace.subscribe('large', {
      propose: (input) => ({
        content: -input,
        source: 'large',
        salience: input < 10 ? 0.2 : 0.8,
      }),
      receive: () => undefined,
    });

    const first = workspace.compete(3);
    const second = workspace.compete(30);

    expect(first?.source).toBe('small');
    expect(second?.source).toBe('large');
    // The encoder holds each winner's content, tagged with its salience
    expect(buffer.traces().map((t) => t.content)).toEqual([6, -30]);
    expect(buffer.traces().map((t) => t.marker.arousal)).toEqual([0.9, 0.8]);
    // A winner is withheld from its own source
    expect(heardBySmall).toEqual([-30]);
  });

  it('consolidated replay trains the predictive loop', () => {
    // Wire: Buffer (pre-loaded) → Consolidation → Predictive Loop
    const layer = createLevelPredictor(0);
    const hierarchy = createPredictiveHierarchy([layer]);
    const buffer = createExperienceBuffer<number>(50);
    const consolidation = createConsolidationLoop(buffer, sequentialReplay(10), {
      consolidate(batch: Trace<number>[]): void {
        for (const t of batch) {
          hierarchy.process(t.content);
        }
      },
    });

    for (let i = 0; i < 20; i++) {
      buffer.encode(10, 1);
    }
    for (let i = 0; i < 30; i++) {
      consolidation.cycle();
    }

    // The model learned the replayed value without any online input
    expect(layer.predict(0)).toBeCloseTo(10);
  });

  it('full pipeline: competition → broadcast → consolidation → learning', () => {
    const pipeline = createFullPipeline({
      level: 50,
      bufferCapacity: 100,
      replay: sequentialReplay(10),
    });

    for (let i = 0; i < 50; i++) {
      pipeline.tick(100);
    }

    // The signal reached the model only through the buffer and replay
    expect(pipeline.layer.predict(0)).toBeCloseTo(100);
  });

  it('temporal decoupling: early broadcasts influence later learning', () => {
    // Same broadcasts, two replay strategies: most-recent vs uniform sampling
    const recentOnly = createFullPipeline({
      level: 0,
      rate: 0.02,
      bufferCapacity: 200,
      replay: sequentialReplay(20),
    });
    const mixed = createFullPipeline({
      level: 0,
      rate: 0.02,
      bufferCapacity: 200,
      replay: uniformReplay(20, seededRandom(1)),
    });

    for (const pipeline of [recentOnly, mixed]) {
      // Phase 1: signals at +50; phase 2: signals at -50
      for (let i = 0; i < 30; i++) pipeline.tick(50);
      for (let i = 0; i < 30; i++) pipeline.tick(-50);
      // Offline consolidation after the last broadcast
      for (let i = 0; i < 40; i++) pipeline.consolidation.cycle();
    }

    // Recent-only replay forgets phase 1
    expect(recentOnly.layer.predict(0)).toBeCloseTo(-50, 1);
    // Uniform replay keeps phase 1 in the model: the level sits nearer the
    // mean of both phases (0) than the recent phase (-50)
    const mixedLevel = mixed.layer.predict(0);
    expect(Math.abs(mixedLevel)).toBeLessThan(Math.abs(mixedLevel + 50));
  });

  describe('Observer + Pandemonium', () => {
    it('detects when winning bid strength diverges from actual output quality', () => {
      // An overconfident demon: bids 0.95, output always wrong
      const pandemonium = createPandemonium<number, number>(
        [{ evaluate: () => ({ output: 999, strength: 0.95 }) }],
        winnerTakeAll()
      );
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      const winner = pandemonium.compete(42)[0];

      // Self-report: the strength the winner claimed
      observer.collectReport({
        content: winner.strength,
        source: 'pandemonium',
        timestamp: 0,
        confidence: winner.strength,
      });
      // Observation: measured quality (output 999, expected 42 → 0)
      observer.collectObservation({
        content: 1 - Math.min(1, Math.abs(winner.output - 42) / 100),
        probe: 'output-quality',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBeCloseTo(0.95);
    });
  });

  describe('Observer + Predictive Loop', () => {
    it('detects when hierarchy error on training data diverges from held-out error', () => {
      const hierarchy = createPredictiveHierarchy([createLevelPredictor(50)]);
      for (let i = 0; i < 50; i++) {
        hierarchy.process(0);
      }

      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      // Self-report: the hierarchy's own error on the training input
      observer.collectReport({
        content: Math.abs(hierarchy.processWithTrace(0).errors[0]),
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });
      // Observation: error on a held-out input the model never saw
      observer.collectObservation({
        content: Math.abs(hierarchy.layers[0].predict(100) - 100),
        probe: 'held-out-evaluation',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].report.content).toBeLessThan(1);
      expect(divergences[0].magnitude).toBeGreaterThan(99);
    });
  });

  describe('Observer + full pipeline with modulation feedback', () => {
    it('Observer-driven precision modulation converges where the unmodulated control oscillates', () => {
      const TICKS = 15;
      // rate 2 at precision 1: each sweep flips the level's sign, |level| stays 20
      const createOscillator = () =>
        createFullPipeline({
          level: 20,
          rate: 2,
          bufferCapacity: 50,
          replay: sequentialReplay(1),
        });

      const control = createOscillator();
      for (let i = 0; i < TICKS; i++) {
        control.tick(0);
      }

      const modulated = createOscillator();
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
        modulationThreshold: 5,
      });
      observer.registerModulationTarget('predictive-loop', {
        onModulation() {
          const { hierarchy } = modulated;
          hierarchy.setPrecision(hierarchy.precision() * 0.85);
        },
      });

      for (let i = 0; i < TICKS; i++) {
        modulated.tick(0);
        // Report the model's distance from the target; observe() compares
        // only this tick's pair
        observer.collectReport({
          content: Math.abs(modulated.layer.predict(0)),
          source: 'predictive-loop',
          timestamp: i,
          confidence: 0.9,
        });
        observer.collectObservation({
          content: 0,
          probe: 'convergence-target',
          timestamp: i,
        });
        observer.observe();
      }

      // Three ticks exceed the threshold (|level| 20, 14, 6.2), then modulation stops
      expect(modulated.hierarchy.precision()).toBeCloseTo(0.85 ** 3);
      expect(Math.abs(control.layer.predict(0))).toBeCloseTo(20);
      expect(Math.abs(modulated.layer.predict(0))).toBeLessThan(0.01);
    });
  });

  describe('Repertoire → Pandemonium → Global Workspace (nursery pipeline)', () => {
    it('training in the repertoire changes which demon wins and is broadcast', () => {
      const repertoire = createRepertoire<number, number>({
        members: [member('accurate', 42, 0.5), member('loud', 70, 0.6)],
        aggregator: weightedAverageCrossCheck(),
        diversity: hebbianDiversity({
          potentiationRate: 0.5,
          depressionRate: 0.5,
          coactivation: closeness,
        }),
      });
      const pandemonium = createPandemonium(
        repertoireAsDemons(repertoire),
        winnerTakeAll()
      );

      // Untrained: the louder member outbids the accurate one
      expect(pandemonium.compete(42)[0].output).toBe(70);

      // Hebbian training on input 42 strengthens the co-active member
      for (let i = 0; i < 5; i++) {
        repertoire.crossCheck(42);
      }
      expect(weightOf(repertoire, 'accurate')).toBeGreaterThan(
        weightOf(repertoire, 'loud')
      );

      // The same demons now bid with trained weights; the winner is broadcast
      const workspace = createWorkspace<number>();
      const received: number[] = [];
      workspace.subscribe('listener', {
        propose: () => null,
        receive: (b) => {
          received.push(b.content);
        },
      });
      competeThenBroadcast(workspace, pandemonium, 42);

      expect(received).toEqual([42]);
    });
  });

  describe('Observer + Repertoire', () => {
    it('detects diversity collapse via disagreement drop', () => {
      const healthy = createRepertoire({
        members: [member('a', 10, 1), member('b', 50, 1), member('c', 90, 1)],
        aggregator: weightedAverageCrossCheck(),
      });
      const collapsed = createRepertoire({
        members: [member('a', 50, 1), member('b', 50, 1), member('c', 50, 1)],
        aggregator: weightedAverageCrossCheck(),
      });

      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });
      // Self-report: the collapsed repertoire's disagreement
      observer.collectReport({
        content: collapsed.crossCheck(0).disagreement,
        source: 'repertoire',
        timestamp: 0,
        confidence: 0.9,
      });
      // Observation: the healthy repertoire's disagreement as baseline
      observer.collectObservation({
        content: healthy.crossCheck(0).disagreement,
        probe: 'diversity-baseline',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].report.content).toBe(0);
      // Variance of 10, 50, 90 at equal weights
      expect(divergences[0].magnitude).toBeCloseTo(3200 / 3);
    });
  });

  // -----------------------------------------------------------------------
  // Neuromodulatory Dial composition
  // -----------------------------------------------------------------------
  describe('Neuromodulatory Dial composition', () => {
    it('Dial → Pandemonium: DA lowers softmax temperature, the winning bid takes a larger share', () => {
      const strategy = softmax<string>(1);
      const pandemonium = createPandemonium<number, string>(
        [
          { evaluate: () => ({ output: 'strong', strength: 0.8 }) },
          { evaluate: () => ({ output: 'weak', strength: 0.4 }) },
        ],
        strategy
      );
      const dial = createDial(
        dopamineToPandemoniumTemperature(strategy.setTemperature, 0.1, 2.0)
      );
      const winnerShare = () =>
        pandemonium.compete(0).find((bid) => bid.output === 'strong')?.strength;

      dial.tick();
      // DA 0.5 → temperature 1.05
      expect(strategy.temperature).toBeCloseTo(1.05);
      expect(winnerShare()).toBeCloseTo(0.594);

      driveAndTick(dial, 'dopamine', 0.4);
      // DA 0.82 → temperature 0.442
      expect(strategy.temperature).toBeCloseTo(0.442);
      expect(winnerShare()).toBeCloseTo(0.712);
    });

    it('Observer divergence → NE drive → Predictive Loop: higher precision, larger update per sweep', () => {
      const calm = createPrecisionModulatedLoop();
      const alerted = createPrecisionModulatedLoop();

      // The Observer drives the alerted loop's NE on divergence
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
        modulationThreshold: 0.1,
      });
      observer.registerModulationTarget('dial-ne', {
        onModulation(signal) {
          alerted.dial.drive({
            channel: 'norepinephrine',
            magnitude: signal.adjustment * 0.3,
            mode: 'phasic',
            source: 'observer',
          });
        },
      });
      observer.collectReport({
        content: 0.9,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 0.1,
        probe: 'actual-performance',
        timestamp: 0,
      });
      observer.observe();

      calm.dial.tick();
      alerted.dial.tick();

      // NE 0.4 → precision 0.46; NE 0.568 → precision 0.611
      expect(calm.hierarchy.precision()).toBeCloseTo(0.46);
      expect(alerted.hierarchy.precision()).toBeCloseTo(0.611);
      // Same model, same input: the update scales with precision
      const calmUpdate = sweepUpdate(calm.hierarchy, 10);
      const alertedUpdate = sweepUpdate(alerted.hierarchy, 10);
      expect(alertedUpdate / calmUpdate).toBeCloseTo(0.6112 / 0.46);
    });

    it('Dial → Repertoire: ACh sets the learning rate, weights change more in the next cycle', () => {
      function trainOneCycle(achDrive: number) {
        const repertoire = createRepertoire<number, number>({
          members: [member('near', 10, 0.5), member('far', 50, 0.5)],
          aggregator: weightedAverageCrossCheck(),
          diversity: hebbianDiversity({
            potentiationRate: 0.5,
            depressionRate: 0.5,
            coactivation: closeness,
          }),
        });
        const dial = createDial(
          acetylcholineToLearningRate(repertoire.setLearningRate, 0.01, 0.5)
        );
        driveAndTick(dial, 'acetylcholine', achDrive);
        repertoire.crossCheck(10);
        return {
          learningRate: repertoire.learningRate,
          change: weightOf(repertoire, 'near') - 0.5,
        };
      }

      const lowACh = trainOneCycle(-0.4);
      const highACh = trainOneCycle(0.4);

      // ACh 0.16 → 0.088; ACh 0.84 → 0.422
      expect(lowACh.learningRate).toBeCloseTo(0.088);
      expect(highACh.learningRate).toBeCloseTo(0.422);
      // The full Hebbian step for the co-active member is +0.25; the
      // repertoire applies the learning rate's share of it
      expect(lowACh.change).toBeCloseTo(0.25 * lowACh.learningRate, 3);
      expect(highACh.change).toBeCloseTo(0.25 * highACh.learningRate, 3);
    });

    it('Dial → Memory Consolidation: 5-HT sets the temporal window, older traces become eligible for replay', () => {
      const buffer = createExperienceBuffer<number>(50);
      for (let i = 0; i < 20; i++) {
        buffer.encode(i); // timestamps 0..19
      }
      const replay = windowedReplay(sequentialReplay<number>(50));
      const replayed: number[][] = [];
      const consolidation = createConsolidationLoop(buffer, replay, {
        consolidate(batch) {
          replayed.push(batch.map((t) => t.timestamp));
        },
      });
      const dial = createDial(
        serotoninToTemporalWindow(replay.setTemporalWindow, 2, 20)
      );

      // Low 5-HT (0.06) → window 3.08: only the newest traces
      driveAndTick(dial, 'serotonin', -0.6);
      consolidation.cycle();
      // High 5-HT (1.0) → window 20: every trace
      driveAndTick(dial, 'serotonin', 1);
      consolidation.cycle();

      const [narrow, wide] = replayed;
      expect(narrow).toEqual([19, 18, 17, 16]);
      expect(wide).toHaveLength(20);
      expect(wide).toContain(0);
    });

    it('Dial → Memory Consolidation: gate depth from Dial state reaches the durable target', () => {
      const dial = createDial();
      const gate: ConsolidationGate = {
        depth: (state) => state['serotonin'].effective,
      };
      const saves: { traces: number; depth: number | undefined }[] = [];
      const { target } = createDurableTarget<
        number,
        { traces: number; depth: number | undefined }
      >((batch, _current, depth) => ({ traces: batch.length, depth }), {
        save: (state) => {
          saves.push(state);
        },
        load: () => null,
      });
      const buffer = createExperienceBuffer<number>(10);
      const consolidation = createConsolidationLoop(
        buffer,
        sequentialReplay(10),
        createGatedTarget(target, gate, () => dial.state)
      );
      buffer.encode(1);
      buffer.encode(2);
      buffer.encode(3);

      // Low 5-HT (0.15): depth below the gate threshold (0.3), nothing is written
      driveAndTick(dial, 'serotonin', -0.5);
      consolidation.cycle();
      expect(saves).toEqual([]);

      // High 5-HT (0.915): the gate opens; reduce receives the depth and the
      // three traces once, though they were replayed on both cycles
      driveAndTick(dial, 'serotonin', 0.8);
      consolidation.cycle();
      expect(dial.state.serotonin.effective).toBeCloseTo(0.915);
      expect(saves).toEqual([
        { traces: 3, depth: dial.state.serotonin.effective },
      ]);
    });

    it('Dial modulates multiple patterns simultaneously', () => {
      const strategy = softmax<number>(1);
      const hierarchy = createPredictiveHierarchy([createLevelPredictor(0)]);
      const repertoire = createRepertoire<number, number>({
        members: [],
        aggregator: weightedAverageCrossCheck(),
      });
      const replay = windowedReplay(sequentialReplay<number>(10));
      const dial = createDial(
        dopamineToPandemoniumTemperature(strategy.setTemperature, 0.1, 2.0),
        norepinephrineToPrecisionGain(hierarchy.setPrecision, 0.1, 1.0),
        acetylcholineToLearningRate(repertoire.setLearningRate, 0.01, 0.5),
        serotoninToTemporalWindow(replay.setTemporalWindow, 10, 100)
      );

      dial.tick();

      // One tick sets all four parameters from the channels' set-points
      expect(strategy.temperature).toBeCloseTo(1.05); // DA 0.5
      expect(hierarchy.precision()).toBeCloseTo(0.46); // NE 0.4
      expect(repertoire.learningRate).toBeCloseTo(0.255); // ACh 0.5
      expect(replay.temporalWindow).toBeCloseTo(64); // 5-HT 0.6

      // A drive on one channel moves only that channel's target
      driveAndTick(dial, 'dopamine', 0.4);
      expect(strategy.temperature).toBeCloseTo(0.442);
      expect(hierarchy.precision()).toBeCloseTo(0.46);
      expect(repertoire.learningRate).toBeCloseTo(0.255);
      expect(replay.temporalWindow).toBeCloseTo(64);
    });
  });

  // -----------------------------------------------------------------------
  // Narrative Self Aggregator composition
  // -----------------------------------------------------------------------
  describe('Narrative Self Aggregator composition', () => {
    it('Memory Consolidation → Narrative Self: buffer timestamps set episode boundaries', () => {
      let now = 0;
      const buffer = createExperienceBuffer<number>(50, () => now);
      for (const [time, content] of [
        [0, 10],
        [1, 20],
        [2, 30],
        [10, 40],
        [11, 50],
      ]) {
        now = time;
        buffer.encode(content, 1);
      }

      const self = createNarrativeSelf<number>({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(3, last),
        editorial: recencyEditorial(0.95),
        coherence: tagCoherence(),
      });
      const state = self.reconstruct();

      // The gap between t=2 and t=10 splits the traces into two episodes
      expect(state.trajectory.map((e) => e.id)).toEqual(['ep-0-2', 'ep-10-11']);
      expect(state.trajectory.map((e) => e.content)).toEqual([30, 50]);
      // Equal arousal: recency alone ranks the later episode higher
      expect(state.trajectory[0].salience).toBeCloseTo(0.95 ** 9);
      expect(state.trajectory[1].salience).toBe(1);
    });

    it('Narrative Self → Observer: coherence divergence detection', () => {
      let now = 0;
      const buffer = createExperienceBuffer<number>(50, () => now);
      buffer.encode(10, 1);
      now = 20;
      buffer.encode(20, 1);

      // Every episode carries the same tag: the narrative reports coherence 1
      const self = createNarrativeSelf<number>({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, last, () => ['routine']),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
        clock: () => now,
      });
      self.reconstruct();
      const report = narrativeAsSelfReport(self);
      if (!report) throw new Error('no narrative state');

      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });
      observer.collectReport(report);
      // Behaviour is measured as far less consistent
      observer.collectObservation({
        content: 0.2,
        probe: 'behavioral-coherence',
        timestamp: now,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].report.source).toBe('narrative-self');
      expect(divergences[0].magnitude).toBeCloseTo(0.8);
    });

    it('Narrative Self → Consolidation: a replay cycle reconstructs the narrative', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 1);

      const self = createNarrativeSelf<number>({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, last),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
      });
      const consolidated: NarrativeState<number>[] = [];
      const consolidation = createConsolidationLoop(
        buffer,
        sequentialReplay(5),
        narrativeAsConsolidationTarget({
          narrative: self,
          onConsolidated: (state) => {
            consolidated.push(state);
          },
        })
      );

      expect(self.currentState).toBeNull();
      consolidation.cycle();

      expect(consolidated).toHaveLength(1);
      expect(self.currentState).toBe(consolidated[0]);
      expect(consolidated[0].trajectory.map((e) => e.id)).toEqual(['ep-0-1']);
    });

    it('Dial → Narrative Self: DA modulates episode salience via gain function', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 1);
      buffer.encode(30, 1);

      // Editorial strategy with a Dial-adjustable salience multiplier
      let salienceMultiplier = 1.0;
      const self = createNarrativeSelf<number>({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, last),
        editorial: {
          compose(episodes) {
            return episodes.map((e) => ({
              ...e,
              salience: e.salience * salienceMultiplier,
            }));
          },
        },
        coherence: tagCoherence(),
      });
      const dial = createDial({
        channel: 'dopamine',
        targetParam: 'narrative.salienceMultiplier',
        apply(effective) {
          salienceMultiplier = 0.5 + effective;
        },
      });

      const baseline = self.reconstruct();
      driveAndTick(dial, 'dopamine', 0.3);
      const modulated = self.reconstruct();

      // Same traces, same episode; DA 0.74 → multiplier 1.24
      expect(modulated.trajectory[0].id).toBe(baseline.trajectory[0].id);
      expect(baseline.totalSalience).toBe(1);
      expect(modulated.totalSalience).toBeCloseTo(1.24);
    });
  });

  // -----------------------------------------------------------------------
  // Counterfactual Engine composition
  // -----------------------------------------------------------------------
  describe('Counterfactual Engine composition', () => {
    it('Predictive Loop → Counterfactuals: decoupled simulation preserves model', () => {
      // Train a layer in a hierarchy, then reuse it as the simulator
      const layer = createOffsetPredictor(5);
      const hierarchy = createPredictiveHierarchy([layer]);
      for (let i = 0; i < 50; i++) {
        hierarchy.process(10);
      }

      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(layer),
        generators: [
          stochasticGenerator<number>(
            () => ({ variable: 'perturb', apply: (s) => s + 50 }),
            5
          ),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 5,
      });

      const before = layer.predict(10);
      let outcomes = engine.evaluate(10, emptyContext());
      for (let i = 0; i < 20; i++) {
        outcomes = engine.evaluate(10, emptyContext());
      }

      // The trained model produced the outcomes and is unchanged by them
      expect(outcomes).toHaveLength(5);
      expect(outcomes[0].contrastiveValue).toBeCloseTo(50);
      expect(layer.predict(10)).toBe(before);
    });

    it('Counterfactuals → Memory: the highest-contrast outcome is replayed first', () => {
      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createOffsetPredictor(0)),
        generators: [
          errorDrivenGenerator<number>((actual, idx) => ({
            variable: `error-${idx}`,
            apply: (s) => s + (idx + 1) * 10,
          })),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });
      // Three errors → hypotheticals 10, 20, 30
      const outcomes = engine.evaluate(0, {
        ...emptyContext(),
        recentErrors: [0.1, 0.2, 0.3],
      });

      const buffer = createExperienceBuffer<number>(50);
      for (const t of outcomesAsTraces(outcomes, 0.01, () => 0)) {
        buffer.encode(t.content, t.marker);
      }
      const replayed: number[] = [];
      createConsolidationLoop(buffer, prioritizedReplay(1), {
        consolidate(batch) {
          replayed.push(...batch.map((t) => t.content));
        },
      }).cycle();

      // Contrast 30, 20, 10 → arousal 0.3, 0.2, 0.1
      expect(buffer.traces().map((t) => t.marker.arousal)).toEqual([
        expect.closeTo(0.3),
        expect.closeTo(0.2),
        expect.closeTo(0.1),
      ]);
      expect(replayed).toEqual([30]);
    });

    it('Narrative Self → Counterfactuals: episode boundaries as branch points', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 5); // high-arousal boundary
      buffer.encode(30, 1);
      buffer.encode(40, 5); // high-arousal boundary
      buffer.encode(50, 1);

      const self = createNarrativeSelf<number>({
        traceSource: () => buffer.traces(),
        segmentation: salienceSegmentation(5, last),
        editorial: recencyEditorial(0.9),
        coherence: tagCoherence(),
      });
      const state = self.reconstruct();
      expect(state.trajectory.map((e) => e.id)).toEqual([
        'ep-0-0',
        'ep-1-2',
        'ep-3-4',
      ]);

      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createOffsetPredictor(0)),
        generators: [
          narrativeBranchGenerator<number>((actual, episode) => ({
            variable: `alt-${episode.id}`,
            apply: (s) => s + episode.content,
          })),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 20,
      });
      const outcomes = engine.evaluate(0, {
        ...emptyContext(),
        narrativeEpisodes: state.trajectory,
      });

      // One branch per episode, ranked by the episode content it adds
      expect(outcomes.map((o) => o.scenario.interventions[0].variable)).toEqual(
        ['alt-ep-3-4', 'alt-ep-1-2', 'alt-ep-0-0']
      );
      expect(outcomes.map((o) => o.contrastiveValue)).toEqual([50, 30, 10]);
    });

    it('Observer → Counterfactuals: the largest divergence drives scenario generation', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });
      observer.collectReport({
        content: 0.3,
        source: 'model-a',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectReport({
        content: 0.9,
        source: 'model-b',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 0.1,
        probe: 'reality',
        timestamp: 0,
      });
      const divergences = observer.observe();
      expect(divergences.map((d) => d.report.source)).toEqual([
        'model-a',
        'model-b',
      ]);

      // Budget of one scenario, sized by the divergence it explores
      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createOffsetPredictor(0)),
        generators: [
          divergenceDrivenGenerator<number>(
            (actual, idx) => ({
              variable: divergences[idx].report.source,
              apply: (s) => s + divergences[idx].magnitude * 100,
            }),
            1
          ),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });
      const outcomes = engine.evaluate(0, {
        ...emptyContext(),
        recentDivergences: divergences.map((d) => d.magnitude),
      });

      // model-b diverged by 0.8, model-a by 0.2
      expect(outcomes).toHaveLength(1);
      expect(outcomes[0].scenario.source).toBe('divergence-driven');
      expect(outcomes[0].scenario.interventions[0].variable).toBe('model-b');
      expect(outcomes[0].contrastiveValue).toBeCloseTo(80);
    });

    it('Dial → Counterfactuals: DA sets exploration breadth, scenarios reach further', () => {
      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createOffsetPredictor(0)),
        generators: [
          stochasticGenerator<number>(
            (actual, breadth) => ({
              variable: 'reach',
              apply: (s) => s + breadth * 100,
            }),
            1
          ),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });
      const dial = createDial();
      const explore = () =>
        engine.evaluate(0, emptyContext(dial.state.dopamine.effective))[0]
          .contrastiveValue;

      dial.tick();
      const narrow = explore();
      driveAndTick(dial, 'dopamine', 0.5);
      const broad = explore();

      // DA 0.5 → reach 50; DA 0.9 → reach 90
      expect(narrow).toBeCloseTo(50);
      expect(broad).toBeCloseTo(90);
    });
  });

  // -----------------------------------------------------------------------
  // Intentional Stance Adapter composition
  // -----------------------------------------------------------------------
  describe('Intentional Stance Adapter composition', () => {
    const accuracy = (predicted: number, actual: number) =>
      1 / (1 + Math.abs(predicted - actual));

    it('Intentional Stance → Observer: a drop in stance accuracy is a divergence', () => {
      const adapter = createIntentionalStanceAdapter<number>({
        tap: { observe: () => 42 },
        beliefStrategy: latestOutputBelief(() => 0),
        desireStrategy: errorMinimizationDesire(Math.abs, () => 0),
        rationalizer: linearRationalizer((b) => b, 1),
        accuracy,
        demotionThreshold: 0.3,
        windowSize: 5,
      });
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });

      // Round 0: the prediction (42) is correct; the report matches the expected accuracy
      adapter.interpret();
      adapter.scorePrediction(42);
      observer.collectReport(stanceAsSelfReport(adapter, () => 0));
      observer.collectObservation({
        content: 1,
        probe: 'expected-accuracy',
        timestamp: 0,
      });
      expect(observer.observe()).toEqual([]);

      // Round 1: the system does 52; reported accuracy falls to 1/11
      adapter.interpret();
      adapter.scorePrediction(52);
      observer.collectReport(stanceAsSelfReport(adapter, () => 1));
      observer.collectObservation({
        content: 1,
        probe: 'expected-accuracy',
        timestamp: 1,
      });
      const divergences = observer.observe();

      expect(divergences).toHaveLength(1);
      expect(divergences[0].report.source).toBe('intentional-stance-adapter');
      expect(divergences[0].magnitude).toBeCloseTo(10 / 11);
    });

    it('Intentional Stance + Counterfactual Engine: adapter predicts the next simulated outcome', () => {
      // Simulated outcomes 45, 35, 25 (offset 5, hypotheticals 40, 30, 20)
      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createOffsetPredictor(5)),
        generators: [
          errorDrivenGenerator<number>((actual, idx) => ({
            variable: `cf-${idx}`,
            apply: (s) => s + (idx + 1) * 10,
          })),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 5,
      });
      const outcomes = engine.evaluate(10, {
        ...emptyContext(),
        recentErrors: [0.1, 0.2, 0.3],
      });
      expect(outcomes.map((o) => o.simulatedOutcome)).toEqual([45, 35, 25]);

      // The adapter observes the simulated outcomes as behavior
      let next = 0;
      const tap: BehaviorTap<number> = {
        observe: () => outcomes[next++].simulatedOutcome,
      };
      const adapter = createIntentionalStanceAdapter({
        tap,
        beliefStrategy: latestOutputBelief<number>(() => 0),
        desireStrategy: directionalDesire((curr, prev) => curr - prev, 0, () => 0),
        rationalizer: linearRationalizer<number>((b, d, s) => b + (d - b) * s, 1),
        accuracy,
        demotionThreshold: 0.3,
        windowSize: 5,
      });

      adapter.interpret();
      const result = adapter.interpret();

      // Belief 35, desire continues the −10 trend: predicts the third outcome
      expect(result.belief.content).toBe(35);
      expect(result.desire.content).toBe(25);
      expect(result.prediction).toEqual({
        prediction: 25,
        stance: 'intentional',
        confidence: 1,
      });
      expect(adapter.scorePrediction(outcomes[2].simulatedOutcome)).toBe(1);
    });

    it('Intentional Stance wraps Pandemonium via BehaviorTap', () => {
      const demons: Demon<number, number>[] = [
        { evaluate: (input) => ({ output: input * 2, strength: 0.8 }) },
        { evaluate: (input) => ({ output: input * 3, strength: 0.3 }) },
      ];
      const pandemonium = createPandemonium(demons, winnerTakeAll());
      const tap: BehaviorTap<number> = {
        observe: () => pandemonium.compete(10)[0].output,
      };

      const adapter = createIntentionalStanceAdapter({
        tap,
        beliefStrategy: latestOutputBelief<number>(() => 0),
        desireStrategy: errorMinimizationDesire<number>(Math.abs, () => 0),
        rationalizer: linearRationalizer<number>((b, d, s) => b + (d - b) * s, 0.5),
        accuracy,
        demotionThreshold: 0.3,
        windowSize: 5,
      });

      const result = adapter.interpret();

      // The strength-0.8 demon wins: output 10 × 2
      expect(result.belief.content).toBe(20);
      expect(result.prediction.prediction).toBe(20);
      // The competition repeats the output: the prediction scores 1
      expect(adapter.scorePrediction(tap.observe())).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // Afferent Transducer composition
  // -----------------------------------------------------------------------
  describe('Afferent Transducer composition', () => {
    /** Checks with fixed dimension values. */
    function transducerChecks(
      arousal: number,
      valence: number
    ): TransductionCheck<number>[] {
      return [
        { dimension: 'arousal', check: () => arousal },
        { dimension: 'valence', check: () => valence },
        { dimension: 'novelty', check: () => 0.5 },
        { dimension: 'goal-relevance', check: () => 0.6 },
        { dimension: 'conflict', check: () => 0.0 },
      ];
    }

    /** Transducer whose input is the arousal level. */
    function createArousalTransducer() {
      return createAfferentTransducer<number>({
        checks: [
          { dimension: 'arousal', check: (input) => input },
          { dimension: 'goal-relevance', check: () => 0.6 },
        ],
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });
    }

    it('Transducer → Dial → Predictive Loop: arousal drives NE, NE scales the update per sweep', () => {
      function appraiseThenSweep(arousal: number) {
        const { hierarchy, dial } = createPrecisionModulatedLoop();
        const transducer = createAfferentTransducer({
          checks: transducerChecks(arousal, 0.5),
          draftStrategy: dualRouteDraftStrategy(),
          router: createDefaultSignalRouter(),
        });
        for (const drive of transducer.transduce(0).drives) {
          dial.drive(drive);
        }
        dial.tick();
        return {
          precision: hierarchy.precision(),
          update: sweepUpdate(hierarchy, 10),
        };
      }

      const calm = appraiseThenSweep(0.05);
      const aroused = appraiseThenSweep(0.95);

      // Precision at the NE set-point is 0.46
      expect(calm.precision).toBeLessThan(0.46);
      expect(aroused.precision).toBeGreaterThan(0.46);
      expect(aroused.update / calm.update).toBeCloseTo(
        aroused.precision / calm.precision
      );
    });

    it('Transducer → GW: the higher-salience appraisal wins the broadcast', () => {
      const transducer = createArousalTransducer();
      const workspace = createWorkspace<string>();
      const received: string[] = [];
      workspace.subscribe('listener', {
        propose: () => null,
        receive: (b) => {
          received.push(b.content);
        },
      });

      const quiet = transducer.transduce(0.2);
      const loud = transducer.transduce(0.9);
      workspace.submit(appraisalAsBroadcast('quiet', quiet, 'transducer'));
      workspace.submit(appraisalAsBroadcast('loud', loud, 'transducer'));
      const winner = workspace.ignite();

      expect(loud.salience).toBeGreaterThan(quiet.salience);
      expect(winner?.salience).toBe(loud.salience);
      expect(received).toEqual(['loud']);
    });

    it('Transducer → Pandemonium: appraised arousal decides which demon wins', () => {
      const transducer = createArousalTransducer();
      let signals = transducer.transduce(0.9);

      const alarm = appraisalModulatedDemon<number, string>(
        { evaluate: () => ({ output: 'alarm', strength: 0.9 }) },
        () => signals.demonModifiers,
        'arousal'
      );
      const routine: Demon<number, string> = {
        evaluate: () => ({ output: 'routine', strength: 0.5 }),
      };
      const pandemonium = createPandemonium([alarm, routine], winnerTakeAll());

      // High arousal: the alarm demon keeps most of its strength
      expect(pandemonium.compete(0)[0].output).toBe('alarm');

      // Low arousal scales the alarm bid below the routine bid
      signals = transducer.transduce(0.1);
      expect(pandemonium.compete(0)[0].output).toBe('routine');
    });

    it('Dial ↔ Transducer: arousal drives NE, NE gain amplifies the next appraisal', () => {
      const { gainHook, gainFunction } = attentionGainForDimension(
        'arousal',
        'norepinephrine'
      );
      const dial = createDial(gainFunction);
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.8, 0.5),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
        gainHooks: [gainHook],
      });

      // NE at its set-point (0.4) → gain 0.9
      dial.tick();
      expect(gainHook.gain).toBeCloseTo(0.9);
      const first = transducer.transduce(0);

      // Bottom-up: the appraisal's drives raise NE; top-down: NE raises the gain
      for (const drive of first.drives) {
        dial.drive(drive);
      }
      dial.tick();
      expect(gainHook.gain).toBeGreaterThan(0.9);

      // Same input, higher appraised arousal
      const second = transducer.transduce(0);
      expect(second.demonModifiers['arousal']).toBeGreaterThan(
        first.demonModifiers['arousal']
      );
    });

    it('Transducer → Observer: drafts as self-reports for divergence detection', () => {
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.8, 0.7),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });
      transducer.transduce(0);
      const report = draftsAsSelfReport(transducer, () => 0);

      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });
      // Self-report: mean draft salience (0.3 subcortical, 0.4368 cortical)
      observer.collectReport({
        content: report.confidence,
        source: report.source,
        timestamp: report.timestamp,
        confidence: report.confidence,
      });
      // Observation: measured behavioral reactivity
      observer.collectObservation({
        content: 0.1,
        probe: 'behavioral-reactivity',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(report.content.map((d) => d.route)).toEqual([
        'subcortical',
        'cortical',
      ]);
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBeCloseTo(0.2684);
    });

    it('Transducer → Memory: the somatic marker keeps valence through encoding and replay', () => {
      const buffer = createExperienceBuffer<string>(10);
      function encode(content: string, valence: number): void {
        const transducer = createAfferentTransducer({
          checks: transducerChecks(0.8, valence),
          draftStrategy: dualRouteDraftStrategy(),
          router: createDefaultSignalRouter(),
        });
        const { profile } = transducer.transduce(0);
        if (!profile) throw new Error('router resolved no profile');
        buffer.encode(content, appraisalToSomaticMarker(profile));
      }
      encode('loss', 0.1);
      encode('gain', 0.9);

      // Equal arousal; valence tells the traces apart
      const [loss, gain] = buffer.traces();
      expect(loss.marker.arousal).toBe(gain.marker.arousal);
      expect(loss.marker.valence).toBeCloseTo(-0.8);
      expect(gain.marker.valence).toBeCloseTo(0.8);

      // A valence-aware target consolidates them differently
      const avoid: string[] = [];
      const approach: string[] = [];
      const target: ConsolidationTarget<string> = {
        consolidate(batch) {
          for (const t of batch) {
            (t.marker.valence < 0 ? avoid : approach).push(t.content);
          }
        },
      };
      createConsolidationLoop(buffer, sequentialReplay(10), target).cycle();

      expect(avoid).toEqual(['loss']);
      expect(approach).toEqual(['gain']);
    });
  });
});
