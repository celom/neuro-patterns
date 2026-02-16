import type { NeuralPattern } from './neural-pattern.js';

/**
 * A timestamped, prioritized record of a state transition stored in
 * the {@link ExperienceBuffer}.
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
  /** Replay priority — higher values are preferred by prioritized strategies. */
  priority: number;
}

/**
 * A fast-write, bounded-capacity store that encodes state traces as
 * they occur. Maps to hippocampal CA3/CA1 rapid encoding.
 *
 * Bounded capacity is load-bearing: it forces selective consolidation.
 * When full, oldest traces are evicted (FIFO), analogous to
 * hippocampal pattern separation under capacity pressure.
 */
export interface ExperienceBuffer<T> {
  /** Store a new trace. Evicts the oldest trace if at capacity. */
  encode(content: T, priority?: number): void;
  /** Current number of stored traces. */
  readonly size: number;
  /** Maximum number of traces the buffer can hold. */
  readonly capacity: number;
  /** Return a snapshot of all stored traces. */
  traces(): readonly Trace<T>[];
}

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

/**
 * A slow learner that absorbs batches of replayed traces into durable
 * knowledge. Maps to neocortical consolidation in CLS theory.
 *
 * The target is a constructor in the Deutsch sense: once it has
 * consolidated knowledge, it retains the ability to perform the
 * corresponding transformation indefinitely (or until revised).
 */
export interface ConsolidationTarget<T> {
  /** Integrate a batch of replayed content into durable knowledge. */
  consolidate(batch: T[]): void;
}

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
    encode(content: T, priority = 1): void {
      store.push({ content, timestamp: clock++, priority });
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
 * Replay strategy that selects the highest-priority traces.
 * Maps to prioritized experience replay (Schaul et al. 2016)
 * and sharp-wave ripple replay biased toward high-error events.
 *
 * @param batchSize - Maximum number of traces to select.
 */
export function prioritizedReplay<T>(batchSize: number): ReplayStrategy<T> {
  return {
    select(traces: readonly Trace<T>[]): Trace<T>[] {
      return [...traces]
        .sort((a, b) => b.priority - a.priority)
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

/**
 * Create a {@link ConsolidationLoop} that wires together a buffer,
 * replay strategy, and consolidation target.
 *
 * Each call to {@link ConsolidationLoop.cycle} samples traces from the
 * buffer using the strategy and presents the selected contents to the
 * target for slow integration. If the buffer is empty, no
 * consolidation occurs.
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
        target.consolidate(batch.map((t) => t.content));
      }
    },
  };
}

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
        role: 'A timestamped, prioritized record of a state transition. Traces are the substrate-independent unit of experience \u2014 they capture what transformation occurred, not how it was encoded internally.',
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
