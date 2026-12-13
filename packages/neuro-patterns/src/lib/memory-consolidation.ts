/** Appraisal tag on a {@link Trace}. */
export interface SomaticMarker {
  /** In [-1, 1]: positive approach, negative avoid, 0 neutral. */
  valence: number;
  /** In [0, 1]. Ranks traces for replay and eviction. */
  arousal: number;
  /** In [0, 1]. */
  goalRelevance: number;
}

/** Expand `priority` into a {@link SomaticMarker}: arousal and goalRelevance take it, valence 0. */
export function toSomaticMarker(priority: number): SomaticMarker {
  return { valence: 0, arousal: priority, goalRelevance: priority };
}

/** A state recorded by an {@link ExperienceBuffer}. */
export interface Trace<T> {
  content: T;
  /** From the buffer's clock. */
  timestamp: number;
  marker: SomaticMarker;
}

/** Bounded store of traces. */
export interface ExperienceBuffer<T> {
  /**
   * Append a trace, evicting the oldest past capacity. A numeric `marker`
   * goes through {@link toSomaticMarker}; default 1.
   */
  encode(content: T, marker?: SomaticMarker | number): void;
  readonly size: number;
  readonly capacity: number;
  /** Copy of the stored traces, oldest first. */
  traces(): readonly Trace<T>[];
}

/** Selects the traces replayed in a consolidation cycle. */
export interface ReplayStrategy<T> {
  select(traces: readonly Trace<T>[]): Trace<T>[];
}

/** Absorbs replayed traces into durable state. */
export interface ConsolidationTarget<T> {
  /** `depth` in [0, 1] comes from {@link createGatedTarget}; `undefined` when ungated. */
  consolidate(batch: Trace<T>[], depth?: number): void;
}

/** Replays traces from a buffer into a target. */
export interface ConsolidationLoop<T> {
  readonly buffer: ExperienceBuffer<T>;
  readonly target: ConsolidationTarget<T>;
  /**
   * Pass the strategy's selection to the target; skip an empty selection.
   * Selected traces stay in the buffer.
   */
  cycle(): void;
}

/** Create an {@link ExperienceBuffer}. `clock` defaults to a counter from 0, advancing per encode. */
export function createExperienceBuffer<T>(
  capacity: number,
  clock?: () => number
): ExperienceBuffer<T> {
  const store: Trace<T>[] = [];
  let count = 0;
  const now = clock ?? (() => count++);

  return {
    encode(content: T, marker: SomaticMarker | number = 1): void {
      const resolved: SomaticMarker =
        typeof marker === 'number' ? toSomaticMarker(marker) : marker;
      store.push({ content, timestamp: now(), marker: resolved });
      while (store.length > capacity) {
        store.shift();
      }
    },

    get size() {
      return store.length;
    },

    get capacity() {
      return capacity;
    },

    traces(): readonly Trace<T>[] {
      return [...store];
    },
  };
}

/**
 * Sample `batchSize` traces uniformly without replacement; return all, in
 * order, if there are at most `batchSize`. `random` yields values in [0, 1).
 */
export function uniformReplay<T>(
  batchSize: number,
  random: () => number = Math.random
): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      if (traces.length <= batchSize) return [...traces];
      const shuffled = [...traces];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled.slice(0, batchSize);
    },
  };
}

/** Select up to `batchSize` traces, highest arousal first. */
export function prioritizedReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      return [...traces]
        .sort((a, b) => b.marker.arousal - a.marker.arousal)
        .slice(0, batchSize);
    },
  };
}

/** Select up to `batchSize` traces, newest first. */
export function sequentialReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      return [...traces]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, batchSize);
    },
  };
}

/** {@link ReplayStrategy} restricted to a temporal window. */
export interface WindowedReplayStrategy<T> extends ReplayStrategy<T> {
  /** In timestamp units. */
  readonly temporalWindow: number;
  /** Applies from the next `select`. Fits `serotoninToTemporalWindow`'s `setWindow`. */
  setTemporalWindow: (w: number) => void;
}

/**
 * Pass `inner` only traces within `temporalWindow` of the newest timestamp.
 * The default, `Infinity`, passes every trace.
 */
export function windowedReplay<T>(
  inner: ReplayStrategy<T>,
  temporalWindow = Infinity
): WindowedReplayStrategy<T> {
  let current = temporalWindow;

  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      const newest = traces.reduce(
        (max, t) => Math.max(max, t.timestamp),
        -Infinity
      );
      return inner.select(
        traces.filter((t) => t.timestamp >= newest - current)
      );
    },

    get temporalWindow() {
      return current;
    },

    setTemporalWindow(w: number): void {
      current = w;
    },
  };
}

/** Create a {@link ConsolidationLoop} replaying `strategy`'s selection from `buffer` into `target`. */
export function createConsolidationLoop<T>(
  buffer: ExperienceBuffer<T>,
  strategy: ReplayStrategy<T>,
  target: ConsolidationTarget<T>
): ConsolidationLoop<T> {
  return {
    buffer,
    target,
    cycle(): void {
      const batch = strategy.select(buffer.traces());
      if (batch.length > 0) {
        target.consolidate(batch);
      }
    },
  };
}

/** Durable store for consolidated state. */
export interface StorageBackend<S> {
  save(state: S): void;
  /** Return the last saved state; `null` before the first save. */
  load(): S | null;
}

/**
 * Create a {@link ConsolidationTarget} that sets its state to
 * `reduce(batch, state, depth)` and saves it to `backend` on each
 * `consolidate`.
 *
 * Hydrates from `backend.load()`; a throwing load starts from `null`.
 * Returns the hydrated state for seeding other components as a prior.
 *
 * `reduce` should be lossy and decay older state. It receives `depth`
 * when the target is wrapped by {@link createGatedTarget}.
 */
export function createDurableTarget<T, S>(
  reduce: (batch: Trace<T>[], current: S | null, depth?: number) => S,
  backend: StorageBackend<S>,
): { target: ConsolidationTarget<T>; hydrated: S | null } {
  let current: S | null = null;
  try {
    current = backend.load();
  } catch {
    current = null;
  }

  const hydrated = current;

  const target: ConsolidationTarget<T> = {
    consolidate(batch: Trace<T>[], depth?: number): void {
      current = reduce(batch, current, depth);
      backend.save(current);
    },
  };

  return { target, hydrated };
}

/** Maps neuromodulator state to consolidation depth. */
export interface ConsolidationGate {
  /**
   * Return depth in [0, 1]: ~0.3–0.5 shallow (quiet waking, light NREM),
   * ~0.8–1 deep (slow-wave sleep).
   */
  depth(state: Record<string, { tonic: number; phasic: number; effective: number }>): number;
}

/** Trims the {@link createGatedTarget} hot buffer. */
export interface EvictionStrategy<T> {
  /** Return at most `capacity` survivors. */
  evict(buffer: Trace<T>[], capacity: number): Trace<T>[];
}

/**
 * Keep the `capacity` highest-arousal traces, highest first. Returns
 * `buffer` itself when within capacity.
 */
export function arousalEviction<T>(): EvictionStrategy<T> {
  return {
    evict(buffer: Trace<T>[], capacity: number): Trace<T>[] {
      if (buffer.length <= capacity) return buffer;
      return [...buffer]
        .sort((a, b) => b.marker.arousal - a.marker.arousal)
        .slice(0, capacity);
    },
  };
}

/**
 * Wrap `inner` so each `consolidate` reads `gate.depth(dialState())`.
 * Below `threshold` (default 0.3), traces accumulate in a hot buffer
 * trimmed to `hotCapacity` (default 100) by `eviction` (default
 * {@link arousalEviction}). At or above it, the hot buffer and the batch
 * flush as `inner.consolidate(traces, depth)`, hot buffer first, each
 * trace once by reference; an empty flush is skipped.
 */
export function createGatedTarget<T>(
  inner: ConsolidationTarget<T>,
  gate: ConsolidationGate,
  dialState: () => Record<string, { tonic: number; phasic: number; effective: number }>,
  options?: {
    hotCapacity?: number;
    eviction?: EvictionStrategy<T>;
    threshold?: number;
  },
): ConsolidationTarget<T> {
  const hotCapacity = options?.hotCapacity ?? 100;
  const eviction = options?.eviction ?? arousalEviction<T>();
  const threshold = options?.threshold ?? 0.3;
  let hotBuffer: Trace<T>[] = [];

  return {
    consolidate(batch: Trace<T>[]): void {
      const d = gate.depth(dialState());
      const combined = [...new Set([...hotBuffer, ...batch])];
      if (d >= threshold) {
        hotBuffer = [];
        if (combined.length > 0) {
          inner.consolidate(combined, d);
        }
      } else {
        hotBuffer = eviction.evict(combined, hotCapacity);
      }
    },
  };
}
