/** A single sensor reading from the monitored stream. */
export interface SensorReading {
  /** The sensor value (e.g., temperature, pressure). */
  value: number;
  /** Tick number when the reading was taken. */
  timestamp: number;
  /** Sensor identifier. */
  channel: string;
}

/** Interpretation labels for the signal state. */
export type Interpretation = 'normal' | 'spike' | 'drift' | 'fault';

/** Configuration for the signal generator. */
export interface GeneratorConfig {
  /** Baseline mean value. */
  baseline: number;
  /** Gaussian noise standard deviation. */
  noiseStdDev: number;
  /** Sinusoidal amplitude. */
  sinAmplitude: number;
  /** Sinusoidal period in ticks. */
  sinPeriod: number;
  /** Probability of a spike on any given tick. */
  spikeProbability: number;
  /** Spike amplitude range [min, max]. */
  spikeRange: [number, number];
  /** Probability of starting/continuing a drift. */
  driftProbability: number;
  /** Drift rate per tick. */
  driftRate: number;
  /** Probability of a sensor dropout (NaN). */
  dropoutProbability: number;
}

/** Configuration for the monitor pipeline. */
export interface MonitorConfig {
  /** Signal generator instance. */
  generator: SignalGenerator;
  /** Sensor channel name. */
  channel: string;
  /** Optional callback for actions produced by the loop. */
  onAction?: (action: SensorReading) => void;
}

/** Interface for the signal generator. */
export interface SignalGenerator {
  /** Produce the next reading. */
  next(): SensorReading;
  /** Reset internal state. */
  reset(): void;
}
