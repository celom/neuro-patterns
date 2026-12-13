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

/** Configuration for {@link createObserver}. */
export interface ObserverConfig<T> {
  /** Scores each report/observation pair. */
  strategy: DivergenceStrategy<T>;
  /** Adds a second comparison per pair, using the report's expected observation. */
  counterfactualProbe?: CounterfactualProbe<T>;
  /** {@link Observer.observe} modulates on magnitudes above this. Default: 0. */
  modulationThreshold?: number;
  /**
   * Maximum retained reports, and maximum retained observations. Collecting
   * past it evicts the oldest (FIFO). Default: 256.
   */
  capacity?: number;
  /** Source of {@link Divergence.detectedAt}. Default: `Date.now`. */
  clock?: () => number;
}

/**
 * Collects self-reports and observations, compares them pairwise, and
 * feeds divergences back as modulation signals.
 */
export interface Observer<T> {
  /** Retain a report, evicting the oldest at capacity. */
  collectReport(report: SelfReport<T>): void;
  /** Retain an observation, evicting the oldest at capacity. */
  collectObservation(observation: Observation<T>): void;
  /**
   * Divergences across every retained report/observation pair. Emits no
   * modulation and leaves the pairs {@link Observer.observe} has yet to
   * compare unchanged.
   */
  detectDivergences(): Divergence<T>[];
  /** Register a callback for modulation signals; `name` becomes the signal's `target`. */
  registerModulationTarget(name: string, callback: ModulationCallback<T>): void;
  /**
   * Compare each retained pair that no earlier `observe()` compared, and
   * signal every registered target once per divergence above the
   * modulation threshold. Returns the divergences of those pairs.
   */
  observe(): Divergence<T>[];
  /** Snapshot of retained reports, oldest first. */
  reports(): readonly SelfReport<T>[];
  /** Snapshot of retained observations, oldest first. */
  observations(): readonly Observation<T>[];
}

/**
 * Create an {@link Observer}.
 *
 * A report pairs with an observation while both are retained, whichever
 * arrives first. A divergence has magnitude above 0; one with a
 * counterfactual report carries the source `counterfactual:<source>`.
 * A signal's adjustment is the magnitude clamped to [-1, 1].
 */
export function createObserver<T>(config: ObserverConfig<T>): Observer<T> {
  const reportLog: SelfReport<T>[] = [];
  const observationLog: Observation<T>[] = [];
  const modulationTargets = new Map<string, ModulationCallback<T>>();
  const threshold = config.modulationThreshold ?? 0;
  const capacity = config.capacity ?? 256;
  const clock = config.clock ?? Date.now;
  const probe = config.counterfactualProbe;
  // Entries at the tail of each log that observe() has yet to pair.
  let newReports = 0;
  let newObservations = 0;

  /**
   * Compare the pairs whose report index is at least `firstNewReport` or
   * whose observation index is at least `firstNewObservation`.
   */
  function detect(
    firstNewReport: number,
    firstNewObservation: number
  ): Divergence<T>[] {
    const divergences: Divergence<T>[] = [];

    function pass(toCompared: (report: SelfReport<T>) => SelfReport<T>): void {
      reportLog.forEach((stored, i) => {
        const first = i >= firstNewReport ? 0 : firstNewObservation;
        if (first >= observationLog.length) return;
        const report = toCompared(stored);
        for (let j = first; j < observationLog.length; j++) {
          const observation = observationLog[j];
          const magnitude = config.strategy.compare(report, observation);
          if (magnitude !== null && magnitude > 0) {
            divergences.push({
              report,
              observation,
              magnitude,
              detectedAt: clock(),
            });
          }
        }
      });
    }

    pass((report) => report);
    if (probe) {
      pass((report) => ({
        content: probe.expectedObservation(report).content,
        source: `counterfactual:${report.source}`,
        timestamp: report.timestamp,
        confidence: report.confidence,
      }));
    }

    return divergences;
  }

  return {
    collectReport(report: SelfReport<T>): void {
      reportLog.push(report);
      if (reportLog.length > capacity) reportLog.shift();
      newReports = Math.min(newReports + 1, reportLog.length);
    },
    collectObservation(observation: Observation<T>): void {
      observationLog.push(observation);
      if (observationLog.length > capacity) observationLog.shift();
      newObservations = Math.min(newObservations + 1, observationLog.length);
    },
    detectDivergences(): Divergence<T>[] {
      return detect(0, 0);
    },
    registerModulationTarget(
      name: string,
      callback: ModulationCallback<T>
    ): void {
      modulationTargets.set(name, callback);
    },
    observe(): Divergence<T>[] {
      const divergences = detect(
        reportLog.length - newReports,
        observationLog.length - newObservations
      );
      newReports = 0;
      newObservations = 0;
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
