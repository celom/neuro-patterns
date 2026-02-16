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
} from './narrative-self.js';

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
    consolidate(batch: number[]): void {
      for (const value of batch) {
        hierarchy.process(value);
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
        consolidate(batch: number[]): void {
          for (const value of batch) {
            hierarchy.process(value);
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
      expect(modulated.state.learningRate).toBeLessThan(2.0);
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
});
