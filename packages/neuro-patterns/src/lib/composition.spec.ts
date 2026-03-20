import {
  createPredictiveHierarchy,
  PredictiveHierarchy,
  type PredictiveLayer,
} from './predictive-loop.js';
import {
  createPandemonium,
  winnerTakeAll,
  type Bid,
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
  sequentialReplay,
  type ConsolidationLoop,
  type ConsolidationTarget,
  type ExperienceBuffer,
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
  type Contribution,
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
  narrativeAsConsolidationTarget,
  _resetEpisodeCounter,
  type Episode,
} from './narrative-self.js';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  errorDrivenGenerator,
  narrativeBranchGenerator,
  absoluteContrast,
  outcomesAsTraces,
} from './counterfactual-engine.js';
import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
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
  draftsAsSelfReport,
  attentionGainForDimension,
  type TransductionCheck,
} from './afferent-transducer.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

/** Numeric predictive layer with learnable bias (same shape as predictive-loop.spec.ts). */
function createNumericPredictor(bias: number): PredictiveLayer<number> {
  let currentBias = bias;
  return {
    predict(context: number): number {
      return context + currentBias;
    },
    computeError(prediction: number, actual: number): number {
      return actual - prediction;
    },
    update(error: number): void {
      currentBias += error * 0.1;
    },
  };
}

/** Specialist that encodes every GW broadcast into the experience buffer. */
function createBufferEncoderSpecialist<T>(
  buffer: ExperienceBuffer<T>
): Specialist<T> {
  return {
    propose(): Broadcast<T> | null {
      return null; // listener only — does not compete
    },
    receive(broadcast: Broadcast<T>): void {
      buffer.encode(broadcast.content, broadcast.salience);
    },
  };
}

/** Consolidation target that feeds replayed values through the predictive hierarchy. */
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

/** Run the compete → submit → ignite pipeline (no consolidation). */
function competeThenBroadcast(
  workspace: Workspace<number>,
  pandemonium: Pandemonium<number, number>,
  signal: number
): void {
  const winners = pandemonium.compete(signal);
  for (const bid of winners) {
    workspace.submit({
      content: bid.output,
      source: 'pandemonium',
      salience: bid.strength,
    });
  }
  workspace.ignite();
}

/** Run one full pipeline tick: compete → submit → ignite → consolidate. */
function tick(
  workspace: Workspace<number>,
  pandemonium: Pandemonium<number, number>,
  consolidation: ConsolidationLoop<number>,
  signal: number
): void {
  competeThenBroadcast(workspace, pandemonium, signal);
  consolidation.cycle();
}

/** Wire all 4 patterns into a full pipeline. */
function createFullPipeline(opts: {
  bias: number;
  bufferCapacity: number;
  replayBatchSize: number;
}) {
  const hierarchy = createPredictiveHierarchy([
    createNumericPredictor(opts.bias),
  ]);
  const buffer = createExperienceBuffer<number>(opts.bufferCapacity);
  const encoder = createBufferEncoderSpecialist(buffer);
  const target = createPredictiveConsolidationTarget(hierarchy);
  const consolidation = createConsolidationLoop(
    buffer,
    sequentialReplay(opts.replayBatchSize),
    target
  );
  const workspace = createWorkspace<number>();
  workspace.subscribe('encoder', encoder);

  const demon: Demon<number, number> = {
    evaluate(input: number): Bid<number> {
      return { output: input, strength: 1 };
    },
  };
  const pandemonium = createPandemonium([demon], winnerTakeAll());

  return { hierarchy, buffer, workspace, pandemonium, consolidation };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Pattern composition', () => {
  it('data flows from competition through broadcast to buffer', () => {
    // Wire: Pandemonium (1 pass-through demon) → GW → Buffer
    // Deliberately omits consolidation to isolate this seam.
    const demon: Demon<number, number> = {
      evaluate(input: number): Bid<number> {
        return { output: input, strength: 1 };
      },
    };
    const pandemonium = createPandemonium([demon], winnerTakeAll());
    const workspace = createWorkspace<number>();
    const buffer = createExperienceBuffer<number>(10);
    const encoder = createBufferEncoderSpecialist(buffer);

    workspace.subscribe('encoder', encoder);

    competeThenBroadcast(workspace, pandemonium, 42);

    expect(buffer.size).toBe(1);
    expect(buffer.traces()[0].content).toBe(42);
  });

  it('consolidated replay trains the predictive loop', () => {
    // Wire: Buffer (pre-loaded) → Consolidation → Predictive Loop
    const layer = createNumericPredictor(5);
    const hierarchy = createPredictiveHierarchy([layer]);
    const buffer = createExperienceBuffer<number>(50);
    const target = createPredictiveConsolidationTarget(hierarchy);
    const consolidation = createConsolidationLoop(
      buffer,
      sequentialReplay(10),
      target
    );

    // Pre-load buffer with consistent signals
    for (let i = 0; i < 20; i++) {
      buffer.encode(10, 1);
    }

    // Measure initial error via the layer's predict (read-only, no training)
    const initialError = Math.abs(layer.predict(10) - 10);

    // Run consolidation cycles (replays train the hierarchy)
    for (let i = 0; i < 30; i++) {
      consolidation.cycle();
    }

    const finalPrediction = hierarchy.process(10);
    const finalError = Math.abs(finalPrediction - 10);

    expect(finalError).toBeLessThan(initialError);
  });

  it('full pipeline: competition → broadcast → consolidation → learning', () => {
    const { hierarchy, workspace, pandemonium, consolidation } =
      createFullPipeline({ bias: 50, bufferCapacity: 100, replayBatchSize: 10 });

    // Measure initial error
    const initialPrediction = hierarchy.process(100);
    const initialError = Math.abs(initialPrediction - 100);

    // Feed consistent signals through the full pipeline
    for (let i = 0; i < 50; i++) {
      tick(workspace, pandemonium, consolidation, 100);
    }

    const finalPrediction = hierarchy.process(100);
    const finalError = Math.abs(finalPrediction - 100);

    expect(finalError).toBeLessThan(initialError);
  });

  it('temporal decoupling: early broadcasts influence later learning', () => {
    const { hierarchy, workspace, pandemonium, consolidation } =
      createFullPipeline({ bias: 0, bufferCapacity: 200, replayBatchSize: 20 });

    // Phase 1: signals near +50
    for (let i = 0; i < 30; i++) {
      tick(workspace, pandemonium, consolidation, 50);
    }

    // Phase 2: signals near -50
    for (let i = 0; i < 30; i++) {
      tick(workspace, pandemonium, consolidation, -50);
    }

    // Additional consolidation cycles — replays mix both phases
    for (let i = 0; i < 40; i++) {
      consolidation.cycle();
    }

    // The predictor should reflect both signal clusters.
    // With replay of both +50 and -50, the prediction should be closer
    // to 0 (the mean) than to -50 (what pure recency would produce).
    const prediction = hierarchy.process(0);
    const distanceToMean = Math.abs(prediction - 0);
    const distanceToRecent = Math.abs(prediction - -50);

    expect(distanceToMean).toBeLessThan(distanceToRecent);
  });

  describe('Observer + Pandemonium', () => {
    it('detects when winning bid strength diverges from actual output quality', () => {
      // Wire a real Pandemonium with a demon that is overconfident:
      // bids strength 0.95 regardless, but its output is always wrong.
      const wrongDemon: Demon<number, number> = {
        evaluate(): Bid<number> {
          return { output: 999, strength: 0.95 };
        },
      };
      const pandemonium = createPandemonium([wrongDemon], winnerTakeAll());

      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      // Run the real pandemonium, feed its output to the observer
      const bids = pandemonium.compete(42);
      const winner = bids[0];

      // Self-report: the bid strength Pandemonium claimed
      observer.collectReport({
        content: winner.strength,
        source: 'pandemonium',
        timestamp: 0,
        confidence: winner.strength,
      });

      // Observation: external quality measurement (output was 999, expected 42)
      const actualQuality = 1 - Math.min(1, Math.abs(winner.output - 42) / 100);
      observer.collectObservation({
        content: actualQuality,
        probe: 'output-quality',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      // Strength was 0.95, actual quality ~0.0 — large divergence
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBeGreaterThan(0.5);
    });
  });

  describe('Observer + Predictive Loop', () => {
    it('detects when hierarchy error on training data diverges from held-out error', () => {
      // Train a predictive hierarchy on input=0 until it converges there,
      // then check: the hierarchy reports low error on training data (0)
      // but an external probe reveals high error on unseen data (100).
      const hierarchy = createPredictiveHierarchy([
        createNumericPredictor(50),
      ]);

      // Train on input=0 for many rounds — bias converges toward 0
      for (let i = 0; i < 50; i++) {
        hierarchy.process(0);
      }

      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      // Self-report: error on training input (should be small after training)
      const trainingPrediction = hierarchy.layers[0].predict(0);
      const trainingError = Math.abs(trainingPrediction - 0);
      observer.collectReport({
        content: trainingError,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });

      // External observation: error on held-out input (input=100)
      // The hierarchy was trained on 0, so predicting 100 will still
      // have the residual bias applied — the model generalizes poorly.
      const heldOutPrediction = hierarchy.layers[0].predict(100);
      const heldOutError = Math.abs(heldOutPrediction - 100);
      observer.collectObservation({
        content: heldOutError,
        probe: 'held-out-evaluation',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      // Training error is small, held-out error reveals the residual bias
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBeGreaterThan(0);
      // Self-reported (training) error should be smaller than observed (held-out) error
      expect(divergences[0].report.content).toBeLessThan(
        divergences[0].observation.content
      );
    });
  });

  describe('Observer + full pipeline with modulation feedback', () => {
    /**
     * Build a full pipeline with a controllable learning rate.
     * replayBatchSize=1 so each tick produces exactly one process() call,
     * giving clean per-tick dynamics for reasoning about convergence.
     */
    function createModulatablePipeline(initialBias: number, initialLR: number) {
      const state = { bias: initialBias, learningRate: initialLR };

      const layer: PredictiveLayer<number> = {
        predict(context: number): number {
          return context + state.bias;
        },
        computeError(prediction: number, actual: number): number {
          return actual - prediction;
        },
        update(error: number): void {
          state.bias += error * state.learningRate;
        },
      };
      const hierarchy = createPredictiveHierarchy([layer]);

      const buffer = createExperienceBuffer<number>(50);
      const encoder = createBufferEncoderSpecialist(buffer);
      const target: ConsolidationTarget<number> = {
        consolidate(batch: Trace<number>[]): void {
          for (const t of batch) {
            hierarchy.process(t.content);
          }
        },
      };
      const consolidation = createConsolidationLoop(
        buffer,
        sequentialReplay(1),
        target
      );
      const workspace = createWorkspace<number>();
      workspace.subscribe('encoder', encoder);

      const demon: Demon<number, number> = {
        evaluate(input: number): Bid<number> {
          return { output: input, strength: 1 };
        },
      };
      const pandemonium = createPandemonium([demon], winnerTakeAll());

      return { state, workspace, pandemonium, consolidation };
    }

    it('Observer-driven modulation improves convergence vs unmodulated control', () => {
      const TICKS = 15;

      // --- Control: lr=2.0 causes exact oscillation (bias × (1−2) = −bias each tick) ---
      // The bias flips sign every tick but never converges: +20, −20, +20, …
      const control = createModulatablePipeline(20, 2.0);
      for (let i = 0; i < TICKS; i++) {
        tick(control.workspace, control.pandemonium, control.consolidation, 0);
      }
      const controlFinalError = Math.abs(control.state.bias);

      // --- Modulated: same initial lr, but Observer dampens it toward stability ---
      const modulated = createModulatablePipeline(20, 2.0);

      for (let i = 0; i < TICKS; i++) {
        tick(modulated.workspace, modulated.pandemonium, modulated.consolidation, 0);

        // Per-tick snapshot monitoring: detect divergence and modulate.
        // Fresh observer each tick avoids quadratic accumulation of
        // report×observation pairs across the full run.
        const monitor = createObserver<number>({
          strategy: absoluteDivergence(1),
          modulationThreshold: 5,
        });
        monitor.registerModulationTarget('predictive-loop', {
          onModulation() {
            modulated.state.learningRate *= 0.85;
          },
        });
        monitor.collectReport({
          content: Math.abs(modulated.state.bias),
          source: 'predictive-loop',
          timestamp: i,
          confidence: 0.9,
        });
        monitor.collectObservation({
          content: 0,
          probe: 'convergence-target',
          timestamp: i,
        });
        monitor.observe();
      }

      const modulatedFinalError = Math.abs(modulated.state.bias);

      // Modulation fired — lr was dampened below the oscillation boundary
      expect(modulated.state.learningRate).toBeLessThanOrEqual(2.0);
      // Control oscillates forever at |bias|=20; modulated version converges
      expect(modulatedFinalError).toBeLessThan(controlFinalError);
    });
  });

  describe('Repertoire → Pandemonium → Global Workspace (nursery pipeline)', () => {
    it('repertoire-trained members compete as demons and broadcast winners', () => {
      // Build a repertoire of numeric estimators with different biases.
      // Hebbian diversity learns which members are closest to the input,
      // giving them higher weights — which become bid strengths when
      // they graduate into a Pandemonium.
      const members: RepertoireMember<number, number>[] = [
        { id: 'accurate', contribute: () => ({ output: 42, weight: 0.9, memberId: 'accurate' }) },
        { id: 'noisy', contribute: () => ({ output: 70, weight: 0.3, memberId: 'noisy' }) },
        { id: 'broken', contribute: () => ({ output: 999, weight: 0.05, memberId: 'broken' }) },
      ];

      // Graduate members into demons
      const demons = members.map(memberAsDemon);

      // Compete — the accurate member has the highest weight → highest strength
      const pandemonium = createPandemonium(demons, winnerTakeAll());
      const bids = pandemonium.compete(40);
      expect(bids).toHaveLength(1);
      expect(bids[0].output).toBe(42);

      // Broadcast the winner through GW
      const workspace = createWorkspace<number>();
      const received: number[] = [];
      workspace.subscribe('listener', {
        propose: () => null,
        receive: (b) => { received.push(b.content); },
      });

      workspace.submit({
        content: bids[0].output,
        source: 'nursery-pandemonium',
        salience: bids[0].strength,
      });
      workspace.ignite();

      expect(received).toEqual([42]);
    });
  });

  describe('Observer + Repertoire', () => {
    it('detects diversity collapse via disagreement drop', () => {
      // A healthy repertoire has diverse outputs → high disagreement.
      // A collapsed one has identical outputs → zero disagreement.
      // The Observer detects when self-reported disagreement diverges
      // from expected healthy disagreement.

      // Healthy repertoire: diverse members
      const healthyRepertoire = createRepertoire({
        members: [
          { id: 'a', contribute: (): Contribution<number> => ({ output: 10, weight: 1, memberId: 'a' }) },
          { id: 'b', contribute: (): Contribution<number> => ({ output: 50, weight: 1, memberId: 'b' }) },
          { id: 'c', contribute: (): Contribution<number> => ({ output: 90, weight: 1, memberId: 'c' }) },
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      // Collapsed repertoire: all members agree (diversity lost)
      const collapsedRepertoire = createRepertoire({
        members: [
          { id: 'a', contribute: (): Contribution<number> => ({ output: 50, weight: 1, memberId: 'a' }) },
          { id: 'b', contribute: (): Contribution<number> => ({ output: 50, weight: 1, memberId: 'b' }) },
          { id: 'c', contribute: (): Contribution<number> => ({ output: 50, weight: 1, memberId: 'c' }) },
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      const healthyResult = healthyRepertoire.crossCheck(0);
      const collapsedResult = collapsedRepertoire.crossCheck(0);

      // Observer compares self-reported disagreement against expected baseline
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      // Self-report: the repertoire's disagreement metric
      observer.collectReport({
        content: collapsedResult.disagreement,
        source: 'repertoire',
        timestamp: 0,
        confidence: 0.9,
      });

      // Observation: expected healthy disagreement as baseline
      observer.collectObservation({
        content: healthyResult.disagreement,
        probe: 'diversity-baseline',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();

      // Collapsed disagreement (0) vs healthy disagreement (>0) → detected
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBeGreaterThan(0);
      // The collapsed repertoire reports much lower disagreement than expected
      expect(divergences[0].report.content).toBeLessThan(
        divergences[0].observation.content
      );
    });
  });

  // -----------------------------------------------------------------------
  // Neuromodulatory Dial composition
  // -----------------------------------------------------------------------
  describe('Neuromodulatory Dial composition', () => {
    it('Observer divergence -> NE drive -> Predictive Loop precision modulation', () => {
      let precision = 0;
      const config = createDefaultDialConfig();
      config.gains = [
        norepinephrineToPrecisionGain((g) => (precision = g), 0.1, 1.0),
      ];
      const dial = createDialController(config);

      // Baseline
      dial.tick();
      const baselinePrecision = precision;

      // Simulate Observer detecting divergence → drives NE
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 0.1,
      });
      observer.registerModulationTarget('dial-ne', {
        onModulation(signal) {
          dial.drive({
            channel: 'norepinephrine',
            magnitude: signal.adjustment * 0.3,
            mode: 'phasic',
            source: 'observer',
          });
        },
      });

      // Report high confidence, observe poor performance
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

      dial.tick();

      // NE boost should increase precision
      expect(precision).toBeGreaterThan(baselinePrecision);
    });

    it('Dial modulates multiple patterns simultaneously', () => {
      let temperature = 1.0;
      let precision = 0;
      let learningRate = 0;
      let temporalWindow = 0;

      const config = createDefaultDialConfig();
      config.gains = [
        dopamineToPandemoniumTemperature((t) => (temperature = t), 0.1, 2.0),
        norepinephrineToPrecisionGain((g) => (precision = g), 0.1, 1.0),
        acetylcholineToLearningRate((lr) => (learningRate = lr), 0.01, 0.5),
        serotoninToTemporalWindow((w) => (temporalWindow = w), 10, 100),
      ];
      const dial = createDialController(config);

      dial.tick();

      // All four gains should have been applied
      expect(temperature).toBeGreaterThan(0);
      expect(precision).toBeGreaterThan(0);
      expect(learningRate).toBeGreaterThan(0);
      expect(temporalWindow).toBeGreaterThan(0);
    });
  });

  // -----------------------------------------------------------------------
  // Narrative Self Aggregator composition
  // -----------------------------------------------------------------------
  describe('Narrative Self Aggregator composition', () => {
    beforeEach(() => {
      _resetEpisodeCounter();
    });

    it('Memory Consolidation -> Narrative Self: buffer traces as source', () => {
      const buffer = createExperienceBuffer<number>(50);
      for (let i = 0; i < 10; i++) {
        buffer.encode(i * 10, i % 3 === 0 ? 5 : 1);
      }

      const self = createNarrativeSelf({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(3, (cs) => cs[cs.length - 1]),
        editorial: recencyEditorial(0.95),
        coherence: tagCoherence(),
      });

      const state = self.reconstruct();
      expect(state.trajectory.length).toBeGreaterThan(0);
      expect(state.totalSalience).toBeGreaterThan(0);
    });

    it('Narrative Self -> Observer: coherence divergence detection', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 1);

      const self = createNarrativeSelf({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, (cs) => cs[cs.length - 1]),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
      });

      self.reconstruct();
      const report = narrativeAsSelfReport(self)!;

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
      expect(divergences.length).toBeGreaterThan(0);
    });

    it('Narrative Self -> Consolidation: narrative reconstruction as target', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 1);

      let consolidatedState: { coherence: number } | null = null;
      const self = createNarrativeSelf({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, (cs) => cs[cs.length - 1]),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
      });

      const target = narrativeAsConsolidationTarget({
        narrative: self,
        onConsolidated: (state) => {
          consolidatedState = { coherence: state.coherence };
        },
      });

      const consolidation = createConsolidationLoop(
        buffer,
        sequentialReplay(5),
        target as ConsolidationTarget<number>,
      );

      consolidation.cycle();
      expect(consolidatedState).not.toBeNull();
      expect(consolidatedState!.coherence).toBeGreaterThanOrEqual(0);
    });

    it('Dial -> Narrative Self: DA modulates episode salience via gain function', () => {
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 1);
      buffer.encode(30, 1);

      let salienceMultiplier = 1.0;

      const self = createNarrativeSelf({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(10, (cs) => cs[cs.length - 1]),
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

      // Baseline
      self.reconstruct();
      const baselineSalience = self.currentState!.totalSalience;

      // Dial drives DA high → gain function increases salience multiplier
      const config = createDefaultDialConfig();
      config.gains = [
        {
          channel: 'dopamine',
          targetParam: 'narrative.salienceMultiplier',
          apply(effective) {
            salienceMultiplier = 0.5 + effective;
          },
        },
      ];
      const dial = createDialController(config);
      dial.drive({
        channel: 'dopamine',
        magnitude: 0.3,
        mode: 'phasic',
        source: 'reward',
      });
      dial.tick();

      _resetEpisodeCounter();
      self.reconstruct();
      const modulatedSalience = self.currentState!.totalSalience;

      expect(modulatedSalience).toBeGreaterThan(baselineSalience);
    });
  });

  // -----------------------------------------------------------------------
  // Counterfactual Engine composition
  // -----------------------------------------------------------------------
  describe('Counterfactual Engine composition', () => {
    it('Predictive Loop -> Counterfactuals: decoupled simulation preserves model', () => {
      // Train a predictor (consolidated knowledge)
      const layer = createNumericPredictor(0);
      for (let i = 0; i < 50; i++) {
        const pred = layer.predict(10);
        const err = layer.computeError(pred, 10);
        layer.update(err);
      }

      // Use trained layer as simulator
      const sim = predictiveLayerAsSimulator(layer);
      const gen = stochasticGenerator<number>(
        (actual) => ({ variable: 'perturb', apply: (s) => s + 50 }),
        5
      );
      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 5,
      });

      // Record prediction before counterfactual reasoning
      const beforePred = layer.predict(10);

      // Run many counterfactual evaluations
      for (let i = 0; i < 20; i++) {
        engine.evaluate(10, {
          recentErrors: [],
          recentDivergences: [],
          narrativeEpisodes: [],
          explorationBreadth: 0.5,
        });
      }

      // Model is UNCHANGED (decoupling invariant)
      expect(layer.predict(10)).toBe(beforePred);
    });

    it('Counterfactuals -> Memory: high-contrastive outcomes become high-priority traces', () => {
      const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
      const gen = stochasticGenerator<number>(
        (actual) => ({ variable: 'r', apply: (s) => s + 100 }),
        3
      );
      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });

      const outcomes = engine.evaluate(0, {
        recentErrors: [],
        recentDivergences: [],
        narrativeEpisodes: [],
        explorationBreadth: 0.5,
      });

      // Convert to traces and encode into buffer
      const traces = outcomesAsTraces(outcomes, 0.5);
      const buffer = createExperienceBuffer<number>(50);
      for (const t of traces) {
        buffer.encode(t.content, t.marker);
      }

      expect(buffer.traces().length).toBe(3);
      // Highest contrastive value → highest arousal trace
      expect(buffer.traces()[0].marker.arousal).toBeGreaterThan(0);
    });

    it('Narrative Self -> Counterfactuals: episode boundaries as branch points', () => {
      // Create narrative self with episodes
      const buffer = createExperienceBuffer<number>(50);
      buffer.encode(10, 1);
      buffer.encode(20, 5); // high salience boundary
      buffer.encode(30, 1);
      buffer.encode(40, 5); // high salience boundary
      buffer.encode(50, 1);

      _resetEpisodeCounter();
      const self = createNarrativeSelf({
        traceSource: () => buffer.traces(),
        segmentation: temporalSegmentation(2, (cs) => cs[cs.length - 1]),
        editorial: recencyEditorial(0.9),
        coherence: tagCoherence(),
      });

      const state = self.reconstruct();

      // Use narrative episodes as counterfactual branch points
      const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
      const gen = narrativeBranchGenerator<number>(
        (actual, episode) => ({
          variable: `alt-${episode.id}`,
          apply: (s) => s + episode.content,
        })
      );

      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 20,
      });

      const outcomes = engine.evaluate(0, {
        recentErrors: [],
        recentDivergences: [],
        narrativeEpisodes: state.trajectory as readonly Episode<number>[],
        explorationBreadth: 0.5,
      });

      // One counterfactual per narrative episode
      expect(outcomes.length).toBe(state.trajectory.length);
    });

    it('Observer -> Counterfactuals: divergences drive error-based generation', () => {
      // Observer detects divergences
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });

      observer.collectReport({
        content: 0.9,
        source: 'model',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 0.1,
        probe: 'reality',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences.length).toBeGreaterThan(0);

      // Wire divergences into counterfactual context
      const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
      const gen = errorDrivenGenerator<number>(
        (actual, idx) => ({
          variable: `div-${idx}`,
          apply: (s) => s + (idx + 1) * 10,
        })
      );

      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });

      const outcomes = engine.evaluate(0, {
        recentErrors: divergences.map((d) => d.magnitude),
        recentDivergences: divergences.map((d) => d.magnitude),
        narrativeEpisodes: [],
        explorationBreadth: 0.5,
      });

      expect(outcomes.length).toBeGreaterThan(0);
    });

    it('Dial -> Counterfactuals: DA modulates exploration breadth', () => {
      const breadths: number[] = [];
      const gen = stochasticGenerator<number>(
        (actual, breadth) => {
          breadths.push(breadth);
          return { variable: 'r', apply: (s) => s + breadth };
        },
        1
      );
      const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 10,
      });

      // Simulate DA-modulated exploration breadth
      let explorationBreadth = 0.5;
      const config = createDefaultDialConfig();
      config.gains = [
        {
          channel: 'dopamine',
          targetParam: 'counterfactual.breadth',
          apply(effective) {
            explorationBreadth = 0.1 + effective * 0.9;
          },
        },
      ];
      const dial = createDialController(config);

      // Low DA → narrow breadth
      dial.tick();
      engine.evaluate(0, {
        recentErrors: [],
        recentDivergences: [],
        narrativeEpisodes: [],
        explorationBreadth,
      });
      const narrowBreadth = breadths[breadths.length - 1];

      // High DA → broad breadth
      dial.drive({
        channel: 'dopamine',
        magnitude: 0.5,
        mode: 'phasic',
        source: 'reward',
      });
      dial.tick();
      engine.evaluate(0, {
        recentErrors: [],
        recentDivergences: [],
        narrativeEpisodes: [],
        explorationBreadth,
      });
      const broadBreadth = breadths[breadths.length - 1];

      expect(broadBreadth).toBeGreaterThan(narrowBreadth);
    });
  });

  // -----------------------------------------------------------------------
  // Intentional Stance Adapter composition
  // -----------------------------------------------------------------------
  describe('Intentional Stance Adapter composition', () => {
    it('Intentional Stance -> Observer: stance accuracy as self-report', () => {
      const tap: BehaviorTap<number> = { observe: () => 42 };
      const adapter = createIntentionalStanceAdapter({
        tap,
        beliefStrategy: latestOutputBelief<number>(),
        desireStrategy: errorMinimizationDesire<number>((obs) => Math.abs(obs)),
        rationalizer: linearRationalizer<number>((b) => b, 1),
        accuracy: (pred, actual) => 1 / (1 + Math.abs(pred - actual)),
        demotionThreshold: 0.3,
        windowSize: 5,
      });

      adapter.interpret();
      adapter.scorePrediction(42);

      const report = stanceAsSelfReport(adapter);

      // Observer can use this report for divergence detection
      const observer = createObserver<number>({
        strategy: absoluteDivergence(0),
      });

      observer.collectReport(report);
      observer.collectObservation({
        content: 0.5, // expected accuracy baseline
        probe: 'stance-accuracy-baseline',
        timestamp: report.timestamp,
      });

      const divergences = observer.detectDivergences();
      // Report accuracy (1.0) vs baseline (0.5) → divergence detected
      expect(divergences.length).toBeGreaterThan(0);
    });

    it('Intentional Stance + Counterfactual Engine: adapter interprets simulated behavior', () => {
      // Train a predictor
      const layer = createNumericPredictor(5);
      const sim = predictiveLayerAsSimulator(layer);

      // Generate counterfactual outcomes
      const gen = stochasticGenerator<number>(
        (actual) => ({ variable: 'cf', apply: (s) => s + 50 }),
        3
      );
      const engine = createCounterfactualEngine({
        simulator: sim,
        generators: [gen],
        evaluator: absoluteContrast(),
        maxScenarios: 5,
      });

      const outcomes = engine.evaluate(10, {
        recentErrors: [],
        recentDivergences: [],
        narrativeEpisodes: [],
        explorationBreadth: 0.5,
      });

      // Adapter interprets the simulated outcomes as behavior
      let idx = 0;
      const tap: BehaviorTap<number> = {
        observe: () => outcomes[idx++].simulatedOutcome,
      };

      const adapter = createIntentionalStanceAdapter({
        tap,
        beliefStrategy: latestOutputBelief<number>(),
        desireStrategy: errorMinimizationDesire<number>((obs) => Math.abs(obs - 100)),
        rationalizer: linearRationalizer<number>((b, d, s) => b + (d - b) * s, 0.3),
        accuracy: (pred, actual) => 1 / (1 + Math.abs(pred - actual)),
        demotionThreshold: 0.3,
        windowSize: 5,
      });

      // Adapter can attribute beliefs/desires to counterfactual behavior
      const result = adapter.interpret();
      expect(result.belief.content).toBe(outcomes[0].simulatedOutcome);
      expect(result.prediction).toBeDefined();
    });

    it('Intentional Stance wraps Pandemonium via BehaviorTap', () => {
      // Create a pandemonium engine
      const demons: Demon<number, number>[] = [
        { evaluate: (input) => ({ demonId: 'a', output: input * 2, strength: 0.8 }) },
        { evaluate: (input) => ({ demonId: 'b', output: input * 3, strength: 0.3 }) },
      ];
      const pandemonium = createPandemonium(demons, winnerTakeAll());

      // Wrap pandemonium as behavior source
      const lastInput = 10;
      const tap: BehaviorTap<number> = {
        observe: () => {
          const bids = pandemonium.compete(lastInput);
          return bids.length > 0 ? bids[0].output : 0;
        },
      };

      const adapter = createIntentionalStanceAdapter({
        tap,
        beliefStrategy: latestOutputBelief<number>(),
        desireStrategy: errorMinimizationDesire<number>((obs) => Math.abs(obs)),
        rationalizer: linearRationalizer<number>((b, d, s) => b + (d - b) * s, 0.5),
        accuracy: (pred, actual) => 1 / (1 + Math.abs(pred - actual)),
        demotionThreshold: 0.3,
        windowSize: 5,
      });

      const result = adapter.interpret();
      // Demon 'a' wins (strength 0.8 > 0.3), output = 10*2 = 20
      expect(result.belief.content).toBe(20);
    });
  });

  // -----------------------------------------------------------------------
  // Afferent Transducer composition
  // -----------------------------------------------------------------------
  describe('Afferent Transducer composition', () => {
    /** Shared checks that produce controllable dimension values. */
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

    it('Transducer → Dial → Predictive Loop: arousal drives NE, NE modulates precision', () => {
      let precision = 0;
      const config = createDefaultDialConfig();
      config.gains = [
        norepinephrineToPrecisionGain((g) => (precision = g), 0.1, 1.0),
      ];
      const dial = createDialController(config);

      // Baseline
      dial.tick();
      const baselinePrecision = precision;

      // High-arousal transduction → NE drive
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.95, 0.5),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });

      const signals = transducer.transduce(0);
      for (const drive of signals.drives) {
        dial.drive(drive);
      }
      dial.tick();

      // NE boost → precision increase
      expect(precision).toBeGreaterThan(baselinePrecision);
    });

    it('Transducer → GW: salience-gated broadcast', () => {
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.9, 0.7),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });

      const signals = transducer.transduce(0);

      // Create broadcast from transduction
      const broadcast = appraisalAsBroadcast(42, signals, 'transducer');
      expect(broadcast.salience).toBeGreaterThan(0);

      // Submit to workspace and ignite
      const workspace = createWorkspace<number>();
      const received: number[] = [];
      workspace.subscribe('listener', {
        propose: () => null,
        receive: (b) => { received.push(b.content); },
      });

      workspace.submit(broadcast);
      workspace.ignite();

      expect(received).toEqual([42]);
    });

    it('Transducer → Pandemonium: appraisal modulates demon strengths', () => {
      const baseDemon: Demon<number, number> = {
        evaluate: (input) => ({ output: input * 2, strength: 0.8 }),
      };

      // Create transducer with high arousal
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.9, 0.5),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });

      const signals = transducer.transduce(0);

      // Modulate demon with arousal dimension
      const modulated = appraisalModulatedDemon(
        baseDemon,
        () => signals.demonModifiers,
        'arousal'
      );

      const pandemonium = createPandemonium([modulated], winnerTakeAll());
      const bids = pandemonium.compete(10);

      // Bid strength should be modulated by arousal value
      expect(bids).toHaveLength(1);
      expect(bids[0].strength).toBeLessThanOrEqual(0.8); // modulated, not raw
    });

    it('Dial → Transducer: top-down gain modulation (bidirectional)', () => {
      const { gainHook, gainFunction } = attentionGainForDimension(
        'arousal',
        'norepinephrine'
      );

      const config = createDefaultDialConfig();
      config.gains = [gainFunction];
      const dial = createDialController(config);

      // Drive NE high → gain should increase
      dial.drive({
        channel: 'norepinephrine',
        magnitude: 0.4,
        mode: 'phasic',
        source: 'test',
      });
      dial.tick();

      // Gain hook should have been modified by the NE gain function
      expect(gainHook.gain).toBeGreaterThan(1.0);

      // Use the hook in a transducer
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.5, 0.5),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
        gainHooks: [gainHook],
      });

      const signals = transducer.transduce(0);
      // Arousal should be amplified above the base 0.5
      expect(signals.demonModifiers['arousal']).toBeGreaterThan(0.5);
    });

    it('Transducer → Observer: drafts as self-reports for divergence detection', () => {
      const transducer = createAfferentTransducer({
        checks: transducerChecks(0.8, 0.7),
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(),
      });

      transducer.transduce(0);
      const report = draftsAsSelfReport(transducer);

      // Observer can collect this report
      const observer = createObserver<number>({
        strategy: absoluteDivergence(1_000_000),
      });

      // Self-report: average salience of drafts
      observer.collectReport({
        content: report.confidence,
        source: report.source,
        timestamp: 0,
        confidence: report.confidence,
      });

      // External observation: different metric
      observer.collectObservation({
        content: 0.1,
        probe: 'behavioral-reactivity',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      // High transduction salience vs low behavioral reactivity → divergence
      expect(divergences.length).toBeGreaterThan(0);
    });
  });
});
