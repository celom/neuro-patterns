// ---------------------------------------------------------------------------
// Signal Bus — typed message passing scoped to one cognitive tick
// ---------------------------------------------------------------------------

/**
 * The stages of a single cognitive cycle.
 *
 * Not a pipeline — stages run sequentially but cross-talk through
 * the signal bus. The Global Workspace broadcast is the
 * synchronization bottleneck (by design, per Baars).
 */
export type CycleStage =
  | 'perceive'
  | 'predict'
  | 'surprise'
  | 'modulate'
  | 'compete'
  | 'broadcast'
  | 'deliberate'
  | 'observe'
  | 'narrate'
  | 'act'
  | 'consolidate';

/**
 * A typed envelope wrapping any pattern output within a tick.
 *
 * Signals are tick-scoped — they do not persist across ticks.
 * Cross-tick persistence is handled by Memory Consolidation.
 */
export interface Signal<T> {
  /** The payload content. */
  content: T;
  /** Which pattern produced this signal. */
  source: string;
  /** Which cycle stage produced it. */
  stage: CycleStage;
  /** Priority for workspace competition. */
  salience: number;
  /** Tick-local monotonic timestamp. */
  timestamp: number;
}

/**
 * Tick-scoped message bus. Signals are emitted during a tick
 * and drained/cleared when the tick completes.
 *
 * NOT a persistent event bus — scoped to one cognitive cycle.
 */
export interface SignalBus<T> {
  /** Emit a signal into the bus. */
  emit(signal: Signal<T>): void;
  /** Get and remove all signals from a given stage. */
  drain(stage: CycleStage): Signal<T>[];
  /** Read-only view of all signals emitted so far this tick. */
  all(): readonly Signal<T>[];
  /** Clear all signals (called at tick boundary). */
  clear(): void;
}

/** Create an empty tick-scoped {@link SignalBus}. */
export function createSignalBus<T>(): SignalBus<T> {
  let signals: Signal<T>[] = [];

  return {
    emit(signal: Signal<T>): void {
      signals.push(signal);
    },

    drain(stage: CycleStage): Signal<T>[] {
      const matching = signals.filter((s) => s.stage === stage);
      signals = signals.filter((s) => s.stage !== stage);
      return matching;
    },

    all(): readonly Signal<T>[] {
      return [...signals];
    },

    clear(): void {
      signals = [];
    },
  };
}
