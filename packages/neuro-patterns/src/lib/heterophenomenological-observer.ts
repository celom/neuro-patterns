/** A system's claim about its own state. */
export interface SelfReport<T> {
  content: T;
  source: string;
  timestamp: number;
  confidence: number;
}

/** An externally measured fact about the system's behavior. */
export interface Observation<T> {
  content: T;
  probe: string;
  timestamp: number;
}

/** A report/observation pair scored above 0. */
export interface Divergence<T> {
  report: SelfReport<T>;
  observation: Observation<T>;
  magnitude: number;
  detectedAt: number;
}

/** Scores a report against an observation; `null` when not comparable. The {@link Observer} drops scores ≤ 0. */
export interface DivergenceStrategy<T> {
  compare(report: SelfReport<T>, observation: Observation<T>): number | null;
}

/** Predicts the observation an accurate report implies. The {@link Observer} uses only its `content`. */
export interface CounterfactualProbe<T> {
  expectedObservation(report: SelfReport<T>): Observation<T>;
}

/** Feedback for one divergence, sent to one target. */
export interface ModulationSignal<T> {
  divergence: Divergence<T>;
  /** Registered target name. */
  target: string;
  /** `divergence.magnitude` clamped to [-1, 1]. */
  adjustment: number;
}

/** Receiver registered with {@link Observer.registerModulationTarget}. */
export interface ModulationCallback<T> {
  onModulation(signal: ModulationSignal<T>): void;
}

/** Configuration for {@link createObserver}. */
export interface ObserverConfig<T> {
  /** Scores each report/observation pair. */
  strategy: DivergenceStrategy<T>;
  /** Adds a second comparison per pair, using the report's expected observation. */
  counterfactualProbe?: CounterfactualProbe<T>;
  /** {@link Observer.observe} signals magnitudes above this. Default 0. */
  modulationThreshold?: number;
  /** Maximum retained reports, and separately observations; the oldest is evicted past it. Default 256. */
  capacity?: number;
  /** Source of {@link Divergence.detectedAt}. Default `Date.now`. */
  clock?: () => number;
}

/** Pairs self-reports with observations and signals their divergences to registered targets. */
export interface Observer<T> {
  /** Retain a report, evicting the oldest at capacity. */
  collectReport(report: SelfReport<T>): void;
  /** Retain an observation, evicting the oldest at capacity. */
  collectObservation(observation: Observation<T>): void;
  /** Score every retained pair. Signals nothing and leaves pairs pending for {@link Observer.observe}. */
  detectDivergences(): Divergence<T>[];
  /** `name` becomes the signal's `target`; reusing a name replaces its callback. */
  registerModulationTarget(name: string, callback: ModulationCallback<T>): void;
  /**
   * Score each retained pair no earlier `observe` scored, and signal every
   * target once per divergence above the threshold. Returns all divergences
   * found, signalled or not.
   */
  observe(): Divergence<T>[];
  /** Copy of retained reports, oldest first. */
  reports(): readonly SelfReport<T>[];
  /** Copy of retained observations, oldest first. */
  observations(): readonly Observation<T>[];
}

/**
 * Create an {@link Observer}. A report pairs with every observation
 * retained alongside it, whichever arrived first. Divergences come in
 * report then observation order, counterfactual ones last, with report
 * source `counterfactual:<source>`.
 */
export function createObserver<T>(config: ObserverConfig<T>): Observer<T> {
  const reportLog: SelfReport<T>[] = [];
  const observationLog: Observation<T>[] = [];
  const modulationTargets = new Map<string, ModulationCallback<T>>();
  const threshold = config.modulationThreshold ?? 0;
  const capacity = config.capacity ?? 256;
  const clock = config.clock ?? Date.now;
  const probe = config.counterfactualProbe;
  // Tail entries of each log that `observe` has not yet paired.
  let newReports = 0;
  let newObservations = 0;

  /** Score pairs with report index ≥ `firstNewReport` or observation index ≥ `firstNewObservation`. */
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

/** `|report - observation| * confidence`; `null` when timestamps differ by more than `timeWindow`. */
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
 * `|report - observation|`, or 0 below `minDivergence`; `null` when
 * timestamps differ by more than `timeWindow`.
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

/** `|report - observation|`; `null` when timestamps differ by more than `timeWindow`. */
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
