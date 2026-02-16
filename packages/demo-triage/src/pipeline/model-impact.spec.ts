import type { StageStates } from './create-pipeline';
import type { ModelSnapshot } from '../domain/model-impact-types';
import {
  extractSnapshot,
  computeDrifts,
  computeComposite,
  INITIAL_MODEL_IMPACT,
} from './model-impact';

function makeStageStates(
  overrides: Partial<{
    bias: number;
    learningRate: number;
    modulationCount: number;
    avgMagnitude: number;
    memberWeights: Array<{ id: string; output: number; weight: number }>;
    bufferSize: number;
    bufferCapacity: number;
  }> = {}
): StageStates {
  return {
    repertoire: {
      members: overrides.memberWeights ?? [
        { id: 'a', output: 50, weight: 1 },
        { id: 'b', output: 50, weight: 1 },
        { id: 'c', output: 50, weight: 1 },
      ],
      aggregateScore: 50,
      disagreement: 0,
    },
    pandemonium: { bids: [], winnerOutput: null },
    workspace: { lastBroadcast: null, subscriberCount: 2 },
    memory: {
      bufferSize: overrides.bufferSize ?? 0,
      bufferCapacity: overrides.bufferCapacity ?? 50,
      recentTraces: [],
      lastReplaySize: 0,
    },
    predictor: {
      prediction: 0,
      actual: 0,
      error: 0,
      bias: overrides.bias ?? 0,
      learningRate: overrides.learningRate ?? 0.05,
    },
    observer: {
      divergenceCount: 0,
      avgMagnitude: overrides.avgMagnitude ?? 0,
      lastModulation: null,
      modulationCount: overrides.modulationCount ?? 0,
      reportsCount: 0,
      observationsCount: 0,
    },
  };
}

describe('model-impact', () => {
  describe('extractSnapshot', () => {
    it('maps StageStates to a ModelSnapshot', () => {
      const stages = makeStageStates({
        bias: 3,
        learningRate: 0.025,
        modulationCount: 5,
        avgMagnitude: 42,
        bufferSize: 10,
        bufferCapacity: 50,
      });
      const snap = extractSnapshot(stages, 7);

      expect(snap.tick).toBe(7);
      expect(snap.predictorBias).toBe(3);
      expect(snap.learningRate).toBe(0.025);
      expect(snap.modulationCount).toBe(5);
      expect(snap.avgMagnitude).toBe(42);
      expect(snap.memberWeights).toEqual([1, 1, 1]);
      expect(snap.bufferFillRatio).toBeCloseTo(0.2);
    });

    it('extracts member weights from repertoire', () => {
      const stages = makeStageStates({
        memberWeights: [
          { id: 'x', output: 10, weight: 0.8 },
          { id: 'y', output: 20, weight: 1.2 },
        ],
      });
      const snap = extractSnapshot(stages, 0);
      expect(snap.memberWeights).toEqual([0.8, 1.2]);
    });

    it('handles zero buffer capacity', () => {
      const stages = makeStageStates({
        bufferSize: 0,
        bufferCapacity: 0,
      });
      const snap = extractSnapshot(stages, 0);
      expect(snap.bufferFillRatio).toBe(0);
    });
  });

  describe('computeDrifts', () => {
    it('returns all zeros for baseline snapshot', () => {
      const snap: ModelSnapshot = {
        tick: 0,
        predictorBias: 0,
        learningRate: 0.05,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [1, 1, 1],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);

      expect(drifts.bias).toBe(0);
      expect(drifts.learningRate).toBeCloseTo(0);
      expect(drifts.weightDrift).toBe(0);
      expect(drifts.modulationPressure).toBe(0);
      expect(drifts.magnitudeDrift).toBe(0);
    });

    it('normalizes bias drift: bias=5 -> 0.25', () => {
      const snap: ModelSnapshot = {
        tick: 1,
        predictorBias: 5,
        learningRate: 0.05,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [1, 1, 1],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);
      expect(drifts.bias).toBeCloseTo(0.25);
    });

    it('normalizes LR decay: lr=0.025 -> 0.5', () => {
      const snap: ModelSnapshot = {
        tick: 1,
        predictorBias: 0,
        learningRate: 0.025,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [1, 1, 1],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);
      expect(drifts.learningRate).toBeCloseTo(0.5);
    });

    it('caps bias drift at 1', () => {
      const snap: ModelSnapshot = {
        tick: 1,
        predictorBias: 50,
        learningRate: 0.05,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [1, 1, 1],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);
      expect(drifts.bias).toBe(1);
    });

    it('computes weight drift from member weights', () => {
      const snap: ModelSnapshot = {
        tick: 1,
        predictorBias: 0,
        learningRate: 0.05,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [0.8, 1.2, 1.0],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);
      // avg(|0.8-1| + |1.2-1| + |1-1|) = avg(0.2 + 0.2 + 0) = 0.133...
      expect(drifts.weightDrift).toBeCloseTo(0.1333, 3);
    });

    it('handles empty member weights', () => {
      const snap: ModelSnapshot = {
        tick: 0,
        predictorBias: 0,
        learningRate: 0.05,
        modulationCount: 0,
        avgMagnitude: 0,
        memberWeights: [],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 10);
      expect(drifts.weightDrift).toBe(0);
    });

    it('handles zero totalProcessed', () => {
      const snap: ModelSnapshot = {
        tick: 0,
        predictorBias: 0,
        learningRate: 0.05,
        modulationCount: 5,
        avgMagnitude: 0,
        memberWeights: [1, 1, 1],
        bufferFillRatio: 0,
      };
      const drifts = computeDrifts(snap, 0);
      expect(drifts.modulationPressure).toBe(0);
    });
  });

  describe('computeComposite', () => {
    it('returns 0 for zero drifts and no feedback', () => {
      const drifts = {
        bias: 0,
        learningRate: 0,
        weightDrift: 0,
        modulationPressure: 0,
        magnitudeDrift: 0,
      };
      const score = computeComposite(
        drifts,
        { engagedCount: 0, dismissedCount: 0 },
        10
      );
      expect(score).toBe(0);
    });

    it('returns 100 for maximum drifts and full feedback', () => {
      const drifts = {
        bias: 1,
        learningRate: 1,
        weightDrift: 1,
        modulationPressure: 1,
        magnitudeDrift: 1,
      };
      const score = computeComposite(
        drifts,
        { engagedCount: 5, dismissedCount: 5 },
        10
      );
      expect(score).toBe(100);
    });

    it('caps at 100', () => {
      const drifts = {
        bias: 2,
        learningRate: 2,
        weightDrift: 2,
        modulationPressure: 2,
        magnitudeDrift: 2,
      };
      const score = computeComposite(
        drifts,
        { engagedCount: 100, dismissedCount: 100 },
        10
      );
      expect(score).toBe(100);
    });

    it('weights bias and LR most heavily', () => {
      const biasOnly = {
        bias: 1,
        learningRate: 0,
        weightDrift: 0,
        modulationPressure: 0,
        magnitudeDrift: 0,
      };
      const weightOnly = {
        bias: 0,
        learningRate: 0,
        weightDrift: 1,
        modulationPressure: 0,
        magnitudeDrift: 0,
      };
      const fb = { engagedCount: 0, dismissedCount: 0 };
      const biasScore = computeComposite(biasOnly, fb, 10);
      const weightScore = computeComposite(weightOnly, fb, 10);
      expect(biasScore).toBeGreaterThan(weightScore);
    });
  });

  describe('INITIAL_MODEL_IMPACT', () => {
    it('starts with empty history and zero composite', () => {
      expect(INITIAL_MODEL_IMPACT.history).toEqual([]);
      expect(INITIAL_MODEL_IMPACT.compositeScore).toBe(0);
      expect(INITIAL_MODEL_IMPACT.drifts.bias).toBe(0);
      expect(INITIAL_MODEL_IMPACT.drifts.learningRate).toBe(0);
    });
  });
});
