import type { GeneratorConfig, SensorReading, SignalGenerator } from './types';

/** Default generator config producing a realistic sensor stream. */
export const defaultGeneratorConfig: GeneratorConfig = {
  baseline: 70,
  noiseStdDev: 2,
  sinAmplitude: 5,
  sinPeriod: 50,
  spikeProbability: 0.05,
  spikeRange: [15, 30],
  driftProbability: 0.02,
  driftRate: 0.3,
  dropoutProbability: 0.01,
};

function gaussianNoise(stdDev: number): number {
  // Box-Muller transform
  const u1 = Math.random();
  const u2 = Math.random();
  return stdDev * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Create a synthetic signal generator with configurable anomalies. */
export function createSignalGenerator(
  config: Partial<GeneratorConfig> = {},
  channel = 'sensor-alpha',
): SignalGenerator {
  const cfg = { ...defaultGeneratorConfig, ...config };
  let tick = 0;
  let driftAccumulator = 0;
  let isDrifting = false;

  return {
    next(): SensorReading {
      const t = tick++;

      // Check for dropout (sensor fault)
      if (Math.random() < cfg.dropoutProbability) {
        return { value: NaN, timestamp: t, channel };
      }

      // Baseline: sinusoidal + noise
      const sin = cfg.sinAmplitude * Math.sin((2 * Math.PI * t) / cfg.sinPeriod);
      const noise = gaussianNoise(cfg.noiseStdDev);
      let value = cfg.baseline + sin + noise;

      // Drift: gradual mean shift
      if (isDrifting) {
        driftAccumulator += cfg.driftRate;
        // End drift after ~20 ticks on average
        if (Math.random() < 0.05) {
          isDrifting = false;
          driftAccumulator = 0;
        }
      } else if (Math.random() < cfg.driftProbability) {
        isDrifting = true;
        driftAccumulator = 0;
      }
      value += driftAccumulator;

      // Spike: random amplitude burst
      if (Math.random() < cfg.spikeProbability) {
        const [min, max] = cfg.spikeRange;
        const spikeAmp = min + Math.random() * (max - min);
        value += Math.random() > 0.5 ? spikeAmp : -spikeAmp;
      }

      return { value, timestamp: t, channel };
    },

    reset() {
      tick = 0;
      driftAccumulator = 0;
      isDrifting = false;
    },
  };
}
