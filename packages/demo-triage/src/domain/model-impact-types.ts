export interface ModelSnapshot {
  tick: number;
  predictorBias: number;
  learningRate: number;
  modulationCount: number;
  avgMagnitude: number;
  memberWeights: number[];
  bufferFillRatio: number;
}

export interface Drifts {
  bias: number;
  learningRate: number;
  weightDrift: number;
  modulationPressure: number;
  magnitudeDrift: number;
}

export interface ModelImpactState {
  history: ModelSnapshot[];
  compositeScore: number;
  drifts: Drifts;
}
