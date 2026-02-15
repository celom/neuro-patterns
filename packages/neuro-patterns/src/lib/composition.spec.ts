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
});
