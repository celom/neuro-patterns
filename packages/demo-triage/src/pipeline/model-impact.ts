import type { StageStates } from './create-pipeline';
import type { ModelSnapshot, Drifts, ModelImpactState } from '../domain/model-impact-types';

export const INITIAL_MODEL_IMPACT: ModelImpactState = {
  history: [],
  compositeScore: 0,
  drifts: {
    bias: 0,
    learningRate: 0,
    weightDrift: 0,
    modulationPressure: 0,
    magnitudeDrift: 0,
  },
};

export function extractSnapshot(
  stages: StageStates,
  tick: number
): ModelSnapshot {
  return {
    tick,
    predictorBias: stages.predictor.bias,
    learningRate: stages.predictor.learningRate,
    modulationCount: stages.observer.modulationCount,
    avgMagnitude: stages.observer.avgMagnitude,
    memberWeights: stages.repertoire.members.map((m) => m.weight),
    bufferFillRatio:
      stages.memory.bufferCapacity > 0
        ? stages.memory.bufferSize / stages.memory.bufferCapacity
        : 0,
  };
}

export function computeDrifts(
  snapshot: ModelSnapshot,
  totalProcessed: number
): Drifts {
  const biasDrift = Math.min(1, Math.abs(snapshot.predictorBias) / 20);
  const lrDrift = 1 - snapshot.learningRate / 0.05;
  const weightDrift =
    snapshot.memberWeights.length > 0
      ? snapshot.memberWeights.reduce(
          (sum, w) => sum + Math.abs(w - 1.0),
          0
        ) / snapshot.memberWeights.length
      : 0;
  const modulationPressure =
    totalProcessed > 0 ? snapshot.modulationCount / totalProcessed : 0;
  const magnitudeDrift = Math.min(1, snapshot.avgMagnitude / 100);

  return {
    bias: biasDrift,
    learningRate: Math.max(0, Math.min(1, lrDrift)),
    weightDrift: Math.min(1, weightDrift),
    modulationPressure: Math.min(1, modulationPressure),
    magnitudeDrift,
  };
}

export function computeComposite(
  drifts: Drifts,
  userFeedback: { engagedCount: number; dismissedCount: number },
  totalProcessed: number
): number {
  const feedbackTotal = userFeedback.engagedCount + userFeedback.dismissedCount;
  const feedbackRatio =
    totalProcessed > 0 ? Math.min(1, feedbackTotal / totalProcessed) : 0;

  const score =
    drifts.bias * 0.25 +
    drifts.learningRate * 0.25 +
    drifts.weightDrift * 0.15 +
    drifts.modulationPressure * 0.15 +
    drifts.magnitudeDrift * 0.1 +
    feedbackRatio * 0.1;

  return Math.min(100, Math.round(score * 100));
}
