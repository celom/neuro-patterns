import type { Demon } from '@neuro-patterns/neuro-patterns';
import type { SensorReading } from '../domain/types';

/**
 * Tracks a running mean/variance for interpreting readings.
 * Shared across demons so each can reference the same baseline.
 */
export interface BaselineStats {
  mean: number;
  variance: number;
  count: number;
}

export function createBaselineStats(): BaselineStats {
  return { mean: 0, variance: 0, count: 0 };
}

export function updateBaseline(stats: BaselineStats, value: number): void {
  if (Number.isNaN(value)) return;
  stats.count++;
  const delta = value - stats.mean;
  stats.mean += delta / stats.count;
  stats.variance += (delta * (value - stats.mean) - stats.variance) / stats.count;
}

function zScore(value: number, stats: BaselineStats): number {
  if (stats.count < 3 || stats.variance <= 0) return 0;
  return Math.abs(value - stats.mean) / Math.sqrt(stats.variance);
}

/** Normal-operation demon: high confidence when reading is within 2 sigma. */
export function createNormalDemon(stats: BaselineStats): Demon<SensorReading, SensorReading> {
  return {
    evaluate(input: SensorReading) {
      if (Number.isNaN(input.value)) {
        return { output: input, strength: 0 };
      }
      const z = zScore(input.value, stats);
      // Strength inversely proportional to z-score — normal when z < 2
      const strength = Math.max(0, 1 - z / 4);
      return { output: input, strength };
    },
  };
}

/** Spike demon: fires when reading is > 3 sigma from baseline. */
export function createSpikeDemon(stats: BaselineStats): Demon<SensorReading, SensorReading> {
  return {
    evaluate(input: SensorReading) {
      if (Number.isNaN(input.value)) {
        return { output: input, strength: 0 };
      }
      const z = zScore(input.value, stats);
      // Only fires above 3 sigma, strength grows with z
      const strength = z > 3 ? Math.min(1, (z - 3) / 3) : 0;
      return { output: input, strength };
    },
  };
}

/** Drift demon: detects gradual trend changes via moving average divergence. */
export function createDriftDemon(
  stats: BaselineStats,
  windowSize = 10,
): Demon<SensorReading, SensorReading> {
  const window: number[] = [];

  return {
    evaluate(input: SensorReading) {
      if (Number.isNaN(input.value)) {
        return { output: input, strength: 0 };
      }

      window.push(input.value);
      if (window.length > windowSize) window.shift();

      if (window.length < windowSize || stats.count < windowSize) {
        return { output: input, strength: 0 };
      }

      const windowMean = window.reduce((a, b) => a + b, 0) / window.length;
      const drift = Math.abs(windowMean - stats.mean);
      const stdDev = Math.sqrt(Math.max(stats.variance, 0.01));
      const strength = Math.min(1, drift / (2 * stdDev));

      return { output: input, strength };
    },
  };
}

/** Fault demon: detects NaN/dropout values. */
export function createFaultDemon(): Demon<SensorReading, SensorReading> {
  return {
    evaluate(input: SensorReading) {
      const isFault = Number.isNaN(input.value);
      return { output: input, strength: isFault ? 1 : 0 };
    },
  };
}
