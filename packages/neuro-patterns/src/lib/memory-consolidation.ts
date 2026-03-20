import type { NeuralPattern } from './neural-pattern.js';

// ---------------------------------------------------------------------------
// Somatic Marker — structured appraisal context for traces
// ---------------------------------------------------------------------------

/**
 * Multi-dimensional appraisal signal that tags each trace.
 *
 * Replaces the scalar `priority` field. The three axes are
 * semi-independent, following Damasio's somatic marker framework:
 * a single scalar cannot distinguish a near-miss loss (high arousal,
 * negative valence) from an unexpected gain (high arousal, positive
 * valence), yet both should consolidate differently.
 */
export interface SomaticMarker {
  /** [-1, 1] Approach (+) vs avoid (-). Maps to amygdala BLA circuits. */
  valence: number;
  /** [0, 1] Metabolic urgency / activation level. Maps to LC-NE arousal. */
  arousal: number;
  /** [0, 1] Binding strength to active predictive models. Maps to PFC engagement. */
  goalRelevance: number;
}

/**
 * Convert a legacy scalar priority to a {@link SomaticMarker}.
 *
 * This is the unique backward-compatible embedding: scalar priority
 * mapped to arousal and goalRelevance (the two axes it conflated),
 * with neutral valence (no approach/avoid information was available).
 */
export function toSomaticMarker(priority: number): SomaticMarker {
  return { valence: 0, arousal: priority, goalRelevance: priority };
}

// ---------------------------------------------------------------------------
// Trace
// ---------------------------------------------------------------------------

/**
 * A timestamped record of a state transition stored in the
 * {@link ExperienceBuffer}, tagged with a structured somatic marker.
 *
 * Note: "Experience" here denotes an encoded state trace, not a
 * phenomenal episode. The buffer stores patterns of activation —
 * substrate-independent transformation records — not qualia.
 */
export interface Trace<T> {
  /** The recorded state or transition. */
  content: T;
  /** Monotonic encoding timestamp (buffer-local clock). */
  timestamp: number;
  /** Structured somatic marker — appraisal context for consolidation. */
  marker: SomaticMarker;
}

// ---------------------------------------------------------------------------
// ExperienceBuffer
// ---------------------------------------------------------------------------

/**
 * A fast-write, bounded-capacity store that encodes state traces as
 * they occur. Maps to hippocampal CA3/CA1 rapid encoding.
 *
 * Bounded capacity is load-bearing: it forces selective consolidation.
 * When full, oldest traces are evicted (FIFO), analogous to
 * hippocampal pattern separation under capacity pressure.
 */
export interface ExperienceBuffer<T> {
  /**
   * Store a new trace. Evicts the oldest trace if at capacity.
   * Accepts either a {@link SomaticMarker} or a legacy scalar priority.
   */
  encode(content: T, marker?: SomaticMarker | number): void;
  /** Current number of stored traces. */
  readonly size: number;
  /** Maximum number of traces the buffer can hold. */
  readonly capacity: number;
  /** Return a snapshot of all stored traces. */
  traces(): readonly Trace<T>[];
}

// ---------------------------------------------------------------------------
// Replay strategies
// ---------------------------------------------------------------------------

/**
 * Determines which traces to replay from the buffer during a
 * consolidation cycle. Different strategies produce qualitatively
 * different consolidation behavior, analogous to
 * {@link InhibitionStrategy} in Pandemonium.
 */
export interface ReplayStrategy<T> {
  /** Select a batch of traces for replay. */
  select(traces: readonly Trace<T>[]): Trace<T>[];
}

// ---------------------------------------------------------------------------
// ConsolidationTarget
// ---------------------------------------------------------------------------

/**
 * A slow learner that absorbs batches of replayed traces into durable
 * knowledge. Maps to neocortical consolidation in CLS theory.
 *
 * The target receives full {@link Trace} objects (including somatic
 * markers) so that consolidation can be appraisal-aware: high-arousal
 * traces may consolidate differently from low-arousal ones.
 *
 * The target is a constructor in the Deutsch sense: once it has
 * consolidated knowledge, it retains the ability to perform the
 * corresponding transformation indefinitely (or until revised).
 */
export interface ConsolidationTarget<T> {
  /** Integrate a batch of replayed traces into durable knowledge. */
  consolidate(batch: Trace<T>[]): void;
}

// ---------------------------------------------------------------------------
// ConsolidationLoop
// ---------------------------------------------------------------------------

/**
 * Orchestrates the consolidation cycle: selects traces from the buffer
 * via the replay strategy and presents them to the consolidation
 * target for slow integration.
 *
 * The loop is strictly a scheduling mechanism — competence without
 * comprehension. Nothing "observes" the replay; the target's state
 * changes as a mechanical consequence. If observability is needed,
 * compose with the Heterophenomenological Observer (Pattern #6).
 */
export interface ConsolidationLoop<T> {
  /** The fast-write buffer holding recent traces. */
  readonly buffer: ExperienceBuffer<T>;
  /** The slow-learning target for durable knowledge. */
  readonly target: ConsolidationTarget<T>;
  /** Run one consolidation cycle: select from buffer, present to target. */
  cycle(): void;
}

// ---------------------------------------------------------------------------
// Factory: ExperienceBuffer
// ---------------------------------------------------------------------------

/**
 * Create a bounded {@link ExperienceBuffer} with FIFO eviction.
 *
 * @param capacity - Maximum number of traces. Must be positive.
 */
export function createExperienceBuffer<T>(
  capacity: number
): ExperienceBuffer<T> {
  const store: Trace<T>[] = [];
  let clock = 0;

  return {
    encode(content: T, marker: SomaticMarker | number = 1): void {
      const resolved: SomaticMarker =
        typeof marker === 'number' ? toSomaticMarker(marker) : marker;
      store.push({ content, timestamp: clock++, marker: resolved });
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

// ---------------------------------------------------------------------------
// Factory: Replay strategies
// ---------------------------------------------------------------------------

/**
 * Replay strategy that selects a random sample of traces without
 * replacement. Breaks temporal correlations — analogous to uniform
 * experience replay in DQN (Mnih et al. 2015).
 *
 * @param batchSize - Maximum number of traces to sample.
 */
export function uniformReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      if (traces.length <= batchSize) return [...traces];
      const shuffled = [...traces];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled.slice(0, batchSize);
    },
  };
}

/**
 * Replay strategy that selects the highest-arousal traces.
 * Maps to prioritized experience replay (Schaul et al. 2016)
 * and sharp-wave ripple replay biased toward high-error events.
 *
 * @param batchSize - Maximum number of traces to select.
 */
export function prioritizedReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      return [...traces]
        .sort((a, b) => b.marker.arousal - a.marker.arousal)
        .slice(0, batchSize);
    },
  };
}

/**
 * Replay strategy that selects the most recent traces by timestamp.
 * Preserves temporal contiguity — maps to sequence replay during
 * sharp-wave ripples (Buzsaki 2015).
 *
 * @param batchSize - Maximum number of traces to select.
 */
export function sequentialReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      return [...traces]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, batchSize);
    },
  };
}

// ---------------------------------------------------------------------------
// Factory: ConsolidationLoop
// ---------------------------------------------------------------------------

/**
 * Create a {@link ConsolidationLoop} that wires together a buffer,
 * replay strategy, and consolidation target.
 *
 * Each call to {@link ConsolidationLoop.cycle} samples traces from the
 * buffer using the strategy and presents the full traces (including
 * somatic markers) to the target for slow integration. If the buffer
 * is empty, no consolidation occurs.
 *
 * @param buffer - The fast-write experience buffer.
 * @param strategy - How to select traces for replay.
 * @param target - The slow learner to consolidate into.
 */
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

// ---------------------------------------------------------------------------
// StorageBackend — substrate-independent persistence
// ---------------------------------------------------------------------------

/**
 * A persistence backend for durable consolidated state.
 *
 * Implementations may target localStorage, IndexedDB, SQLite, files,
 * or any other durable store. The only contract: save/load are
 * symmetric (load returns what was last saved, or null).
 *
 * Uses `save`/`load` rather than `write`/`read` for substrate
 * neutrality — not all backends have file-like access patterns.
 */
export interface StorageBackend<S> {
  /** Persist consolidated state. */
  save(state: S): void;
  /** Load previously persisted state, or null if cold-starting. */
  load(): S | null;
}

// ---------------------------------------------------------------------------
// Factory: createDurableTarget
// ---------------------------------------------------------------------------

/**
 * Create a {@link ConsolidationTarget} backed by durable storage.
 *
 * On construction, hydrates from `backend.load()`. If load fails or
 * returns null, starts from a cold null state — the constructor's
 * identity does not depend on successful hydration.
 *
 * On each `consolidate()`, calls `reduce(batch, current, depth)` to
 * produce a new consolidated state, then saves it to the backend.
 *
 * Returns both the target and the hydrated state, so the topology
 * builder can wire the initial state into other components (e.g.,
 * seeding a predictive hierarchy with learned weights).
 *
 * **Composition order**: durable target inner, gated target outer:
 * ```
 * createDurableTarget(reduce, backend) → target
 * createGatedTarget(target, gate, dialState) → gatedTarget
 * createConsolidationLoop(buffer, strategy, gatedTarget)
 * ```
 *
 * **Constraint**: hydrated state must enter the topology as a prior
 * (initial weights, learned parameters), never injected mid-tick.
 * It shapes expectations; it does not bypass the error-correction loop.
 *
 * ## Anti-pattern: The Memory Theater
 *
 * The `reduce` function MUST be lossy — `S` cannot reconstruct the
 * original traces. If `reduce` preserves all trace data verbatim, it
 * defeats the purpose of consolidation (compression, forgetting,
 * generalization). The `reduce` function should implement decay:
 * older consolidated state should lose weight relative to new evidence.
 *
 * @param reduce - Compress a batch of traces with current state into new state.
 *   The optional `depth` parameter (0-1) is passed through from a
 *   {@link ConsolidationGate} when wrapped by {@link createGatedTarget}.
 * @param backend - The durable storage backend.
 */
export function createDurableTarget<T, S>(
  reduce: (batch: Trace<T>[], current: S | null, depth?: number) => S,
  backend: StorageBackend<S>,
): { target: ConsolidationTarget<T>; hydrated: S | null } {
  let current: S | null = null;
  try {
    current = backend.load();
  } catch {
    // Cold start — load failure is not fatal
    current = null;
  }

  const hydrated = current;

  const target: ConsolidationTarget<T> = {
    consolidate(batch: Trace<T>[]): void {
      current = reduce(batch, current);
      backend.save(current);
    },
  };

  return { target, hydrated };
}

// ---------------------------------------------------------------------------
// ConsolidationGate — modulator-gated flush
// ---------------------------------------------------------------------------

/**
 * A gate that determines whether and how deeply consolidation should
 * proceed, based purely on neuromodulator state.
 *
 * The gate is a pure function of modulator state — it NEVER inspects
 * buffer contents. This separation ensures the gate cannot become a
 * hidden homunculus with editorial power over what gets remembered.
 *
 * ## Anti-patterns
 *
 * - **The Insomniac**: gate that never opens (consolidation never happens)
 * - **The Narcoleptic**: gate that is always open (gating provides no selectivity)
 */
export interface ConsolidationGate {
  /**
   * Consolidation depth in [0, 1]. Maps to the gradient between:
   * - ~0: No consolidation. Traces buffered but not written.
   * - ~0.3-0.5: Shallow consolidation (quiet waking, light NREM).
   * - ~0.8-1.0: Deep consolidation (slow-wave sleep).
   *
   * The depth value is passed through to the `reduce` function so
   * it can modulate its own compression behavior.
   */
  depth(state: Record<string, { tonic: number; phasic: number; effective: number }>): number;
}

// ---------------------------------------------------------------------------
// EvictionStrategy — injectable hot buffer eviction
// ---------------------------------------------------------------------------

/**
 * Determines which traces to evict from the hot buffer when it
 * exceeds capacity. Follows the same injectable pattern as
 * {@link ReplayStrategy} — the eviction policy is a first-class,
 * replaceable component, not a hardcoded editorial decision.
 */
export interface EvictionStrategy<T> {
  /** Evict traces to bring buffer within capacity. Returns the surviving traces. */
  evict(buffer: Trace<T>[], capacity: number): Trace<T>[];
}

/**
 * Default eviction strategy: remove lowest-arousal traces first.
 *
 * Corresponds to noradrenergic tagging — high-arousal traces
 * preferentially survive periods of consolidation suppression.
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

// ---------------------------------------------------------------------------
// Factory: createGatedTarget
// ---------------------------------------------------------------------------

/**
 * Wrap a {@link ConsolidationTarget} with a modulator-gated buffer.
 *
 * When the gate depth is below `threshold`, incoming traces accumulate
 * in a bounded hot buffer. When depth meets or exceeds `threshold`,
 * the hot buffer plus the current batch flush together to the inner
 * target, with the depth value passed through to the reduce function.
 *
 * The hot buffer uses an injectable {@link EvictionStrategy} (default:
 * {@link arousalEviction}) when it exceeds `hotCapacity`.
 *
 * Gate evaluation happens on each `consolidate()` call (batch arrival).
 * Autonomous flush-on-state-change is a future enhancement.
 *
 * @param inner - The underlying consolidation target.
 * @param gate - Pure function of modulator state → depth.
 * @param dialState - Accessor for current modulator state.
 * @param options - Hot buffer capacity and eviction strategy.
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
      if (d >= threshold) {
        // Flush hot buffer + current batch to inner target
        const combined = [...hotBuffer, ...batch];
        hotBuffer = [];
        if (combined.length > 0) {
          inner.consolidate(combined);
        }
      } else {
        // Accumulate in hot buffer with eviction
        hotBuffer.push(...batch);
        hotBuffer = eviction.evict(hotBuffer, hotCapacity);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type MemoryConsolidationParticipants =
  | 'experienceBuffer'
  | 'trace'
  | 'replayStrategy'
  | 'consolidationTarget'
  | 'consolidationLoop';

/** Pattern descriptor for the Memory Consolidation Loop architecture. */
export const MEMORY_CONSOLIDATION: NeuralPattern<MemoryConsolidationParticipants> =
  {
    name: 'Memory Consolidation Loop',
    intent:
      'Decouple the time of experience from the time of learning by buffering state traces and selectively replaying them to a slow-learning target, preventing catastrophic interference while enabling knowledge integration across temporally separated events.',
    motivation:
      'Sequential learning systems face a fundamental stability-plasticity dilemma: rapid learning of new patterns overwrites previously learned representations. Biological systems solve this through complementary learning systems \u2014 a fast hippocampal buffer that captures episodes and a slow neocortical target that integrates them through offline replay, preserving old knowledge while absorbing new. This architectural separation of fast encoding and slow consolidation is the minimal solution to catastrophic interference.',
    participants: {
      experienceBuffer: {
        name: 'ExperienceBuffer',
        role: 'A fast-write, bounded-capacity store that encodes state traces as they occur. Bounded capacity forces selective consolidation \u2014 not everything can be retained, making replay prioritization necessary. Maps to hippocampal CA3/CA1 rapid encoding.',
      },
      trace: {
        name: 'Trace',
        role: 'A timestamped record tagged with a structured somatic marker (valence, arousal, goal-relevance). Traces are the substrate-independent unit of experience \u2014 they capture what transformation occurred and its appraisal context.',
      },
      replayStrategy: {
        name: 'ReplayStrategy',
        role: 'Determines which traces to replay and in what order. Different strategies (uniform, prioritized, sequential) produce qualitatively different consolidation behavior, analogous to InhibitionStrategy in Pandemonium. Maps to sharp-wave ripple replay selection (150\u2013250 Hz).',
      },
      consolidationTarget: {
        name: 'ConsolidationTarget',
        role: 'A slow learner that absorbs batches of replayed traces into durable knowledge. The target retains learned transformations indefinitely, unlike the buffer which is bounded and lossy. Maps to neocortical slow consolidation.',
      },
      consolidationLoop: {
        name: 'ConsolidationLoop',
        role: 'Orchestrates the consolidation cycle: selects traces from the buffer via the replay strategy and presents them to the target for integration. Strictly a scheduling mechanism \u2014 competence without comprehension.',
      },
    },
    collaborations: [
      {
        between: ['consolidationLoop', 'experienceBuffer'],
        description:
          'The loop reads stored traces from the buffer for replay during each consolidation cycle.',
      },
      {
        between: ['consolidationLoop', 'replayStrategy'],
        description:
          'The loop delegates trace selection to the replay strategy, which determines what subset of buffered traces to present to the target.',
      },
      {
        between: ['consolidationLoop', 'consolidationTarget'],
        description:
          'The loop presents the selected trace batch to the target for slow integration into durable knowledge.',
      },
    ],
    consequences: {
      benefits: [
        'Prevents catastrophic interference \u2014 new learning does not overwrite old knowledge because the target learns slowly from interleaved replay.',
        'Temporally decouples encoding from learning \u2014 experiences can be consolidated long after they occur.',
        'Replay strategies are swappable \u2014 uniform, prioritized, and sequential strategies produce different consolidation behaviors with no structural change.',
        'Bounded buffer capacity forces prioritization, naturally implementing a form of selective attention over memory.',
      ],
      liabilities: [
        'Replay distribution skew \u2014 prioritized replay can bias the consolidated model toward over-represented experiences, requiring importance sampling corrections.',
        'Stale traces \u2014 buffered traces encoded under old models may harm learning if the system has changed significantly since encoding.',
        'Information loss through eviction \u2014 bounded capacity means some traces are permanently lost, and the eviction policy becomes a silent editorial decision.',
        'No natural stopping criterion \u2014 without external observation (see Heterophenomenological Observer), the system lacks a principled way to know when consolidation is complete.',
        'Temporal credit assignment confusion \u2014 shuffled replay breaks temporal contiguity, which can scramble credit assignment in sequential tasks.',
      ],
    },
    knownUses: [
      {
        model:
          "Complementary Learning Systems (McClelland, McNaughton & O'Reilly 1995)",
        description:
          'Theoretical framework proposing that the hippocampus rapidly encodes episodic traces while the neocortex slowly integrates them through interleaved replay, preventing catastrophic interference.',
      },
      {
        model: 'DQN Experience Replay (Mnih et al. 2015)',
        description:
          'Circular buffer stores (state, action, reward, next_state) transition tuples; uniform random mini-batches are sampled to train the Q-network, breaking temporal correlations.',
      },
      {
        model: 'Write-Ahead Log (WAL)',
        description:
          'Database transactions are first written to a fast sequential log, then asynchronously applied to the main data store. The log provides temporal decoupling; periodic checkpointing is the consolidation cycle.',
      },
      {
        model: 'Event Sourcing with Snapshot Materialization',
        description:
          'Events are appended to an immutable log (buffer), and projections (consolidation targets) are periodically rebuilt from batches of events. The snapshot is the consolidated state.',
      },
    ],
    relatedPatterns: [
      'Global Workspace Broadcast',
      'Predictive Loop',
      'Pandemonium Engine',
      'Heterophenomenological Observer',
      'Adaptive Repertoire',
      'Neuromodulatory Dial',
      'Narrative Self Aggregator',
    ],
  };
