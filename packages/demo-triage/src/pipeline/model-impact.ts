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
    dialDrift: 0,
    narrativeCoherenceDrift: 0,
    stanceDrift: 0,
  },
};

const DIAL_DEFAULTS: Record<string, number> = {
  dopamine: 0.5,
  norepinephrine: 0.4,
  acetylcholine: 0.5,
  serotonin: 0.6,
};

export function extractSnapshot(
  stages: StageStates,
  tick: number
): ModelSnapshot {
  const dialLevels: Record<string, number> = {};
  if (stages.dial) {
    for (const [ch, levels] of Object.entries(stages.dial.channels)) {
      dialLevels[ch] = levels.effective;
    }
  }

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
    dialEffectiveLevels: dialLevels,
    narrativeCoherence: stages.narrative?.coherence ?? 1,
    stanceAccuracy: stages.stance?.accuracy ?? 1,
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

  // Dial drift: average deviation from default set-points
  let dialDrift = 0;
  const dialEntries = Object.entries(snapshot.dialEffectiveLevels);
  if (dialEntries.length > 0) {
    dialDrift =
      dialEntries.reduce((sum, [ch, eff]) => {
        const def = DIAL_DEFAULTS[ch] ?? 0.5;
        return sum + Math.abs(eff - def);
      }, 0) / dialEntries.length;
    dialDrift = Math.min(1, dialDrift * 2); // scale: 0.5 deviation → max drift
  }

  // Narrative coherence drift: 1 - coherence (low coherence = high drift)
  const narrativeCoherenceDrift = 1 - snapshot.narrativeCoherence;

  // Stance drift: 1 - accuracy (low accuracy = high drift)
  const stanceDrift = 1 - snapshot.stanceAccuracy;

  return {
    bias: biasDrift,
    learningRate: Math.max(0, Math.min(1, lrDrift)),
    weightDrift: Math.min(1, weightDrift),
    modulationPressure: Math.min(1, modulationPressure),
    magnitudeDrift,
    dialDrift: Math.min(1, dialDrift),
    narrativeCoherenceDrift: Math.max(0, Math.min(1, narrativeCoherenceDrift)),
    stanceDrift: Math.max(0, Math.min(1, stanceDrift)),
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

  // Redistribute weights to include new drift dimensions (sum = 1.0)
  const score =
    drifts.bias * 0.2 +
    drifts.learningRate * 0.2 +
    drifts.weightDrift * 0.1 +
    drifts.modulationPressure * 0.1 +
    drifts.magnitudeDrift * 0.08 +
    drifts.dialDrift * 0.1 +
    drifts.narrativeCoherenceDrift * 0.07 +
    drifts.stanceDrift * 0.07 +
    feedbackRatio * 0.08;

  return Math.min(100, Math.round(score * 100));
}
