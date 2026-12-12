/** A system's claim about its own internal state. Treated as data, not truth. */
export interface SelfReport<T> {
  content: T;
  source: string;
  timestamp: number;
  confidence: number;
}

/** An externally measurable fact about the system's behavior. */
export interface Observation<T> {
  content: T;
  probe: string;
  timestamp: number;
}

/** A detected discrepancy between a self-report and an observation. */
export interface Divergence<T> {
  report: SelfReport<T>;
  observation: Observation<T>;
  magnitude: number;
  detectedAt: number;
}

/** Compares a self-report against an observation. Returns magnitude or null if not comparable. */
export interface DivergenceStrategy<T> {
  compare(report: SelfReport<T>, observation: Observation<T>): number | null;
}

/**
 * Generates expected observations from self-reports — models
 * "what WOULD we observe if this report is accurate?"
 *
 * This counterfactual structure provides a second divergence channel
 * that detects not just report-observation gaps but report-implication gaps.
 */
export interface CounterfactualProbe<T> {
  expectedObservation(report: SelfReport<T>): Observation<T>;
}

/** A feedback signal emitted when divergences exceed a threshold. */
export interface ModulationSignal<T> {
  divergence: Divergence<T>;
  target: string;
  adjustment: number;
}

/** Downstream handler for modulation signals. */
export interface ModulationCallback<T> {
  onModulation(signal: ModulationSignal<T>): void;
}

export interface ObserverConfig<T> {
  strategy: DivergenceStrategy<T>;
  counterfactualProbe?: CounterfactualProbe<T>;
  modulationThreshold?: number;
}

export interface Observer<T> {
  collectReport(report: SelfReport<T>): void;
  collectObservation(observation: Observation<T>): void;
  detectDivergences(): Divergence<T>[];
  registerModulationTarget(name: string, callback: ModulationCallback<T>): void;
  observe(): Divergence<T>[];
  reports(): readonly SelfReport<T>[];
  observations(): readonly Observation<T>[];
}

export function createObserver<T>(config: ObserverConfig<T>): Observer<T> {
  const reportLog: SelfReport<T>[] = [];
  const observationLog: Observation<T>[] = [];
  const modulationTargets = new Map<string, ModulationCallback<T>>();
  const threshold = config.modulationThreshold ?? 0;
  let clock = 0;

  function detectDivergencesImpl(): Divergence<T>[] {
    const divergences: Divergence<T>[] = [];
    for (const report of reportLog) {
      for (const observation of observationLog) {
        const magnitude = config.strategy.compare(report, observation);
        if (magnitude !== null && magnitude > 0) {
          divergences.push({
            report,
            observation,
            magnitude,
            detectedAt: clock++,
          });
        }
      }
    }

    if (config.counterfactualProbe) {
      for (const report of reportLog) {
        const expected =
          config.counterfactualProbe.expectedObservation(report);
        const syntheticReport: SelfReport<T> = {
          content: expected.content,
          source: `counterfactual:${report.source}`,
          timestamp: report.timestamp,
          confidence: report.confidence,
        };
        for (const observation of observationLog) {
          const magnitude = config.strategy.compare(
            syntheticReport,
            observation
          );
          if (magnitude !== null && magnitude > 0) {
            divergences.push({
              report: syntheticReport,
              observation,
              magnitude,
              detectedAt: clock++,
            });
          }
        }
      }
    }

    return divergences;
  }

  return {
    collectReport(report: SelfReport<T>): void {
      reportLog.push(report);
    },
    collectObservation(observation: Observation<T>): void {
      observationLog.push(observation);
    },
    detectDivergences(): Divergence<T>[] {
      return detectDivergencesImpl();
    },
    registerModulationTarget(
      name: string,
      callback: ModulationCallback<T>
    ): void {
      modulationTargets.set(name, callback);
    },
    observe(): Divergence<T>[] {
      const divergences = detectDivergencesImpl();
      for (const divergence of divergences) {
        if (divergence.magnitude > threshold) {
          for (const [name, callback] of modulationTargets) {
            callback.onModulation({
              divergence,
              target: name,
              adjustment: Math.min(1, Math.max(-1, divergence.magnitude)),
            });
          }
        }
      }
      return divergences;
    },
    reports(): readonly SelfReport<T>[] {
      return [...reportLog];
    },
    observations(): readonly Observation<T>[] {
      return [...observationLog];
    },
  };
}

/**
 * Numeric divergence: absolute difference, weighted by self-reported
 * confidence. Overconfident wrong reports produce large signals.
 */
export function confidenceWeightedDivergence(
  timeWindow: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      return Math.abs(report.content - observation.content) * report.confidence;
    },
  };
}

/**
 * Numeric divergence with noise filtering: only returns magnitude when
 * the absolute difference exceeds a minimum threshold.
 */
export function thresholdDivergence(
  timeWindow: number,
  minDivergence: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      const raw = Math.abs(report.content - observation.content);
      return raw >= minDivergence ? raw : 0;
    },
  };
}

/** Numeric divergence: absolute difference within a time window. */
export function absoluteDivergence(
  timeWindow: number
): DivergenceStrategy<number> {
  return {
    compare(
      report: SelfReport<number>,
      observation: Observation<number>
    ): number | null {
      if (Math.abs(report.timestamp - observation.timestamp) > timeWindow) {
        return null;
      }
      return Math.abs(report.content - observation.content);
    },
  };
}
