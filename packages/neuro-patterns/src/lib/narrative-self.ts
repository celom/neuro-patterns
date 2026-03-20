import type { NeuralPattern } from './neural-pattern.js';
import type { Trace } from './memory-consolidation.js';
import type { SelfReport } from './heterophenomenological-observer.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * An editorially constructed chunk from raw traces.
 *
 * Episodes are the unit of narrative — they are NOT raw data but
 * reconstructed segments shaped by the segmentation strategy.
 * Salience is mutable: editorial strategies revise it each cycle.
 *
 * Maps to hippocampal event representations segmented at
 * event boundaries (Baldassano et al. 2017; Zacks et al. 2007).
 */
export interface Episode<T> {
  readonly id: string;
  content: T;
  startTime: number;
  endTime: number;
  salience: number;
  sources: readonly number[];
  tags: readonly string[];
}

/**
 * The first editorial act — where to draw episode boundaries.
 *
 * Segmentation is the only place where raw traces are consumed.
 * After segmentation, all downstream processing operates on Episodes.
 *
 * Maps to hippocampal event segmentation (Zacks et al. 2007).
 */
export interface SegmentationStrategy<T> {
  segment(traces: readonly Trace<T>[]): Episode<T>[];
}

/**
 * Core editorial process — select, order, weight episodes.
 *
 * ANTI-CARTESIAN: must be a pure function of episodes + config.
 * The editorial strategy has no "understanding" of content —
 * it operates on structural properties (salience, timing, tags)
 * not semantic properties of T.
 */
export interface EditorialStrategy<T> {
  compose(episodes: Episode<T>[]): Episode<T>[];
}

/**
 * Snapshot of the narrative — the "center of narrative gravity"
 * (Dennett 1991).
 *
 * Reconstructed each cycle, NOT a stored entity. The narrative self
 * is not something that persists between reconstructions — it is
 * the pattern that emerges from each reconstruction.
 */
export interface NarrativeState<T> {
  readonly trajectory: readonly Episode<T>[];
  readonly totalSalience: number;
  readonly coherence: number;
  readonly reconstructedAt: number;
}

/**
 * Mechanical coherence measure between adjacent episodes.
 * Returns a score in [0, 1] where 1 is maximally coherent.
 */
export interface CoherenceMetric<T> {
  score(a: Episode<T>, b: Episode<T>): number;
}

/**
 * The aggregator — orchestrates segment → compose → project.
 *
 * Implements the Multiple Drafts model: multiple NarrativeSelf
 * instances can operate on the same trace stream with different
 * editorial strategies, producing different narratives from
 * identical evidence.
 */
export interface NarrativeSelf<T> {
  reconstruct(): NarrativeState<T>;
  readonly currentState: NarrativeState<T> | null;
  readonly strategy: EditorialStrategy<T>;
}

/** Configuration for {@link createNarrativeSelf}. */
export interface NarrativeSelfConfig<T> {
  traceSource: () => readonly Trace<T>[];
  segmentation: SegmentationStrategy<T>;
  editorial: EditorialStrategy<T>;
  coherence: CoherenceMetric<T>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let episodeCounter = 0;

function nextEpisodeId(): string {
  return `ep-${episodeCounter++}`;
}

/** Reset the episode counter (for testing). */
export function _resetEpisodeCounter(): void {
  episodeCounter = 0;
}

function computeCoherence<T>(
  trajectory: readonly Episode<T>[],
  metric: CoherenceMetric<T>
): number {
  if (trajectory.length <= 1) return 1;
  let total = 0;
  for (let i = 0; i < trajectory.length - 1; i++) {
    total += metric.score(trajectory[i], trajectory[i + 1]);
  }
  return total / (trajectory.length - 1);
}

// ---------------------------------------------------------------------------
// Factory: NarrativeSelf
// ---------------------------------------------------------------------------

/**
 * Create a {@link NarrativeSelf} that wires together a trace source,
 * segmentation strategy, editorial strategy, and coherence metric.
 *
 * Each call to {@link NarrativeSelf.reconstruct} runs the full pipeline:
 * 1. Read traces from the source
 * 2. Segment into episodes
 * 3. Apply editorial strategy
 * 4. Compute coherence
 * 5. Return a new NarrativeState
 *
 * The NarrativeSelf retains NO state between reconstructions beyond
 * the most recent NarrativeState snapshot. It is a reconstruction
 * mechanism, not a persistent entity.
 */
export function createNarrativeSelf<T>(
  config: NarrativeSelfConfig<T>
): NarrativeSelf<T> {
  let current: NarrativeState<T> | null = null;

  return {
    reconstruct(): NarrativeState<T> {
      const traces = config.traceSource();
      const episodes = config.segmentation.segment(traces);
      const composed = config.editorial.compose(episodes);

      const totalSalience = composed.reduce((s, e) => s + e.salience, 0);
      const coherence = computeCoherence(composed, config.coherence);

      const state: NarrativeState<T> = {
        trajectory: composed,
        totalSalience,
        coherence,
        reconstructedAt: Date.now(),
      };

      current = state;
      return state;
    },

    get currentState() {
      return current;
    },

    get strategy() {
      return config.editorial;
    },
  };
}

// ---------------------------------------------------------------------------
// Segmentation strategies
// ---------------------------------------------------------------------------

/**
 * Segment traces into episodes based on temporal gaps.
 * A new episode begins whenever the gap between consecutive
 * trace timestamps exceeds maxGap.
 *
 * @param maxGap - Maximum allowed gap between consecutive traces.
 * @param aggregate - Combine trace contents within an episode into one value.
 *
 * Brain mapping: Hippocampal event boundaries detected by temporal
 * discontinuity (Baldassano et al. 2017).
 */
export function temporalSegmentation<T>(
  maxGap: number,
  aggregate: (contents: T[]) => T
): SegmentationStrategy<T> {
  return {
    segment(traces: readonly Trace<T>[]): Episode<T>[] {
      if (traces.length === 0) return [];

      const sorted = [...traces].sort((a, b) => a.timestamp - b.timestamp);
      const episodes: Episode<T>[] = [];
      let group: Trace<T>[] = [sorted[0]];

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].timestamp - sorted[i - 1].timestamp > maxGap) {
          episodes.push(groupToEpisode(group, aggregate));
          group = [sorted[i]];
        } else {
          group.push(sorted[i]);
        }
      }
      episodes.push(groupToEpisode(group, aggregate));

      return episodes;
    },
  };
}

/**
 * Segment traces based on salience spikes. A new episode begins
 * whenever a trace's priority exceeds the threshold.
 *
 * @param threshold - Priority level that triggers a new episode boundary.
 * @param aggregate - Combine trace contents within an episode into one value.
 *
 * Brain mapping: Amygdala-hippocampal tagging of salient events
 * (LaBar & Cabeza 2006).
 */
export function salienceSegmentation<T>(
  threshold: number,
  aggregate: (contents: T[]) => T
): SegmentationStrategy<T> {
  return {
    segment(traces: readonly Trace<T>[]): Episode<T>[] {
      if (traces.length === 0) return [];

      const sorted = [...traces].sort((a, b) => a.timestamp - b.timestamp);
      const episodes: Episode<T>[] = [];
      let group: Trace<T>[] = [sorted[0]];

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].marker.arousal >= threshold) {
          episodes.push(groupToEpisode(group, aggregate));
          group = [sorted[i]];
        } else {
          group.push(sorted[i]);
        }
      }
      episodes.push(groupToEpisode(group, aggregate));

      return episodes;
    },
  };
}

function groupToEpisode<T>(
  group: Trace<T>[],
  aggregate: (contents: T[]) => T
): Episode<T> {
  const content = aggregate(group.map((t) => t.content));
  const avgPriority =
    group.reduce((s, t) => s + t.marker.arousal, 0) / group.length;
  return {
    id: nextEpisodeId(),
    content,
    startTime: group[0].timestamp,
    endTime: group[group.length - 1].timestamp,
    salience: avgPriority,
    sources: group.map((t) => t.timestamp),
    tags: [],
  };
}

// ---------------------------------------------------------------------------
// Editorial strategies
// ---------------------------------------------------------------------------

/**
 * Recency editorial: recent episodes weighted higher.
 *
 * Each episode's salience is scaled by an exponential decay factor
 * based on its distance from the most recent episode.
 *
 * @param decayRate - Decay factor per unit time distance from latest. (0,1).
 *
 * Brain mapping: Temporal gradient in DMN autobiographical memory
 * reconstruction (Hassabis & Maguire 2007).
 */
export function recencyEditorial<T>(decayRate: number): EditorialStrategy<T> {
  return {
    compose(episodes: Episode<T>[]): Episode<T>[] {
      if (episodes.length === 0) return [];
      const maxTime = Math.max(...episodes.map((e) => e.endTime));
      return episodes.map((e) => ({
        ...e,
        salience: e.salience * Math.pow(decayRate, maxTime - e.endTime),
      }));
    },
  };
}

/**
 * Coherence editorial: suppress episodes that are incoherent with
 * their neighbors.
 *
 * Episodes with low coherence scores relative to adjacent episodes
 * have their salience reduced by the suppression rate.
 *
 * @param metric - How to measure coherence between adjacent episodes.
 * @param suppressionRate - How much to suppress incoherent episodes. (0,1).
 *
 * Brain mapping: Schema-consistent reconstruction in medial PFC
 * (Bartlett 1932; Loftus & Palmer 1974).
 */
export function coherenceEditorial<T>(
  metric: CoherenceMetric<T>,
  suppressionRate: number
): EditorialStrategy<T> {
  return {
    compose(episodes: Episode<T>[]): Episode<T>[] {
      if (episodes.length <= 1) return [...episodes];

      return episodes.map((ep, i) => {
        let avgCoherence = 0;
        let neighbors = 0;

        if (i > 0) {
          avgCoherence += metric.score(episodes[i - 1], ep);
          neighbors++;
        }
        if (i < episodes.length - 1) {
          avgCoherence += metric.score(ep, episodes[i + 1]);
          neighbors++;
        }
        avgCoherence /= neighbors;

        // Suppress by (1 - coherence) * suppressionRate
        const suppression = (1 - avgCoherence) * suppressionRate;
        return {
          ...ep,
          salience: ep.salience * (1 - suppression),
        };
      });
    },
  };
}

// ---------------------------------------------------------------------------
// Coherence metrics
// ---------------------------------------------------------------------------

/**
 * Tag-based coherence: Jaccard similarity of episode tag sets.
 *
 * Returns |intersection| / |union|, or 1 if both tag sets are empty
 * (vacuously coherent).
 */
export function tagCoherence<T>(): CoherenceMetric<T> {
  return {
    score(a: Episode<T>, b: Episode<T>): number {
      const setA = new Set(a.tags);
      const setB = new Set(b.tags);

      if (setA.size === 0 && setB.size === 0) return 1;

      const union = new Set([...setA, ...setB]);
      let intersection = 0;
      for (const tag of setA) {
        if (setB.has(tag)) intersection++;
      }

      return intersection / union.size;
    },
  };
}

// ---------------------------------------------------------------------------
// Composition bridges
// ---------------------------------------------------------------------------

/**
 * Bridge: expose narrative coherence as a SelfReport for the
 * Heterophenomenological Observer.
 *
 * PRODUCTIVE TENSION: the Narrative Self and Observer are designed
 * to be in structural opposition. The Narrative Self constructs
 * coherent stories (potentially suppressing veridical but incoherent
 * episodes). The Observer audits those stories against behavioral
 * observations. Neither alone is sufficient: without the Observer,
 * narrative detaches from reality; without narrative, there is no
 * self-model to audit. Together they implement imperfect but
 * functional self-monitoring — analogous to the DMN constructing
 * narratives while the salience network (anterior insula + dACC)
 * monitors them for inconsistency.
 *
 * The narrative's coherence score becomes a self-report that the
 * Observer can compare against external observations of behavioral
 * consistency. Divergence indicates confabulation — the narrative
 * says "I'm coherent" but behavior says otherwise.
 *
 * Maps to mPFC self-referential processing monitored by anterior
 * insula (Northoff et al. 2006; Craig 2009).
 */
export function narrativeAsSelfReport<T>(
  narrative: NarrativeSelf<T>,
  source = 'narrative-self'
): SelfReport<number> | null {
  const state = narrative.currentState;
  if (!state) return null;

  return {
    content: state.coherence,
    source,
    timestamp: state.reconstructedAt,
    confidence: state.totalSalience > 0 ? state.coherence : 0,
  };
}

/**
 * Configuration for {@link narrativeAsConsolidationTarget}.
 */
export interface NarrativeConsolidationConfig<T> {
  narrative: NarrativeSelf<T>;
  onConsolidated?: (state: NarrativeState<T>) => void;
}

/**
 * Bridge: enable narrative trajectories to trigger re-consolidation.
 *
 * When the consolidation loop replays traces, this target
 * reconstructs the narrative and optionally notifies a callback.
 * The narrative benefits from the temporal decoupling of the
 * consolidation loop — reconstruction occurs during "offline" replay.
 *
 * Maps to offline DMN-hippocampal recombination during rest
 * (Andrews-Hanna et al. 2014).
 */
export function narrativeAsConsolidationTarget<T>(
  config: NarrativeConsolidationConfig<T>
): { consolidate(batch: Trace<T>[]): void } {
  return {
    consolidate(): void {
      const state = config.narrative.reconstruct();
      if (config.onConsolidated) {
        config.onConsolidated(state);
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type NarrativeSelfParticipants =
  | 'episode'
  | 'segmentationStrategy'
  | 'editorialStrategy'
  | 'narrativeState'
  | 'coherenceMetric'
  | 'narrativeSelf';

/** Pattern descriptor for the Narrative Self Aggregator architecture. */
export const NARRATIVE_SELF: NeuralPattern<NarrativeSelfParticipants> = {
  name: 'Narrative Self Aggregator',
  intent:
    'Event-sourced identity construction that consumes Memory Consolidation traces, segments them into episodes, and applies mechanical editorial strategies to produce revisable narrative trajectories \u2014 implementing the Multiple Drafts model where multiple concurrent narratives arise from the same trace stream.',
  motivation:
    'A system with memory but no narrative is a system with records but no identity. Memory Consolidation provides temporal persistence \u2014 traces are buffered, replayed, and consolidated. But raw traces are not a self-model. They have no structure beyond timestamp and priority, no boundaries between episodes, and no editorial perspective on which traces matter and how they relate. The Narrative Self Aggregator imposes mechanical editorial structure on the trace stream: segmentation draws episode boundaries, editorial strategies weight and order episodes, and coherence metrics measure the internal consistency of the resulting trajectory. Crucially, the Aggregator is not a single canonical narrator. Multiple NarrativeSelves can operate on the same traces with different strategies, producing different narratives \u2014 Dennett\u2019s Multiple Drafts model realized as a software pattern.',
  participants: {
    episode: {
      name: 'Episode',
      role: 'An editorially constructed chunk from raw traces. Episodes are NOT raw data but reconstructed segments shaped by the segmentation strategy. Salience is mutable \u2014 editorial strategies revise it each cycle. Maps to hippocampal event representations segmented at event boundaries (Baldassano et al. 2017; Zacks et al. 2007).',
    },
    segmentationStrategy: {
      name: 'SegmentationStrategy',
      role: 'The first editorial act \u2014 determines where to draw episode boundaries in the raw trace stream. Analogous to scene boundary detection in film editing. Maps to hippocampal event segmentation driven by prediction error at boundaries (Zacks et al. 2007).',
    },
    editorialStrategy: {
      name: 'EditorialStrategy',
      role: 'Core editorial process that selects, orders, and weights episodes. Must be a pure function of episodes and config \u2014 no "understanding" of content (anti-Cartesian constraint). Different strategies produce different narratives from the same episodes, implementing the Multiple Drafts model. Maps to Default Mode Network narrative construction (Raichle et al. 2001; Hassabis & Maguire 2007).',
    },
    narrativeState: {
      name: 'NarrativeState',
      role: 'Snapshot of the narrative \u2014 the "center of narrative gravity" (Dennett 1991). Reconstructed each cycle, NOT a stored entity. Contains the trajectory (ordered episodes), total salience, and coherence score. Maps to mPFC self-referential processing (Northoff et al. 2006).',
    },
    coherenceMetric: {
      name: 'CoherenceMetric',
      role: 'Mechanical coherence measure between adjacent episodes. Provides the signal for coherence-maximizing editorial strategies and the self-report for Observer monitoring. Maps to schema-consistent reconstruction (Bartlett 1932; Loftus & Palmer 1974).',
    },
    narrativeSelf: {
      name: 'NarrativeSelf',
      role: 'Orchestrates the reconstruction pipeline: segment \u2192 compose \u2192 project. Multiple instances can operate concurrently on the same trace stream with different strategies, producing the Multiple Drafts architecture. The NarrativeSelf is a reconstruction mechanism, not a persistent entity.',
    },
  },
  collaborations: [
    {
      between: ['narrativeSelf', 'segmentationStrategy'],
      description:
        'The NarrativeSelf passes raw traces from the trace source to the segmentation strategy, which returns structured episodes.',
    },
    {
      between: ['narrativeSelf', 'editorialStrategy'],
      description:
        'After segmentation, the NarrativeSelf passes episodes to the editorial strategy for selection, ordering, and salience revision.',
    },
    {
      between: ['narrativeSelf', 'coherenceMetric'],
      description:
        'After editorial composition, the NarrativeSelf uses the coherence metric to compute the overall coherence of the resulting trajectory.',
    },
    {
      between: ['narrativeSelf', 'narrativeState'],
      description:
        'The NarrativeSelf assembles the final NarrativeState snapshot from the composed trajectory, total salience, and coherence score.',
    },
  ],
  consequences: {
    benefits: [
      'Multiple Drafts \u2014 multiple NarrativeSelves on the same trace stream produce different narratives, preventing the Single Draft anti-pattern and enabling narrative competition through Pandemonium.',
      'Editorial strategies are swappable \u2014 recency-weighted, coherence-maximizing, or custom strategies produce qualitatively different identity constructions with no structural change.',
      'Coherence metric provides a self-monitorable signal that composes directly with the Heterophenomenological Observer for confabulation detection.',
      'All salience is revisable \u2014 no episode has permanent weight, preventing the Unchanging Core anti-pattern.',
      'Substrate-independent \u2014 the editorial strategy operates on structural properties (timing, salience, tags) not on the content type T, ensuring the pattern works with any representation.',
    ],
    liabilities: [
      'Narrative Confabulation \u2014 a coherence-maximizing editorial strategy can suppress veridical but incoherent episodes, producing a smooth but false narrative. Mitigated by Observer monitoring of coherence vs behavioral consistency.',
      'Reconstruction Storm \u2014 reconstructing on every trace arrival is expensive and unnecessary. Requires explicit cycle scheduling (compose with consolidation timing).',
      'The Autobiographer \u2014 if the editorial strategy interprets content (requires knowledge of T), it becomes a covert homunculus. The anti-Cartesian constraint (pure function of structural properties) prevents this.',
      'Episode boundary sensitivity \u2014 different segmentation strategies can produce dramatically different episode structures from the same traces, making the narrative fragile to segmentation choice.',
      'The narrative is a pattern, not a thing \u2014 this models Dennett\u2019s "center of narrative gravity" as a computational abstraction. It does not address why (or whether) such a pattern gives rise to subjective experience of identity.',
      'COMPOSITIONAL CONSCIOUSNESS NOTE: the Narrative Self and Heterophenomenological Observer are designed for productive tension — the Narrative Self constructs, the Observer audits. When further composed with Global Workspace (integration), Counterfactual Engine (hypothetical reasoning), and Intentional Stance (mental state attribution), the resulting system exhibits most functional properties that consciousness theories attempt to explain. Whether such composition constitutes consciousness, or merely a functional analog, is a genuinely open question this catalog does not resolve.',
    ],
  },
  knownUses: [
    {
      model:
        'Hippocampal Event Segmentation (Baldassano et al. 2017; Zacks et al. 2007)',
      description:
        'The hippocampus segments continuous experience into discrete events at temporal boundaries, encoding event-level representations that are later recombined during recall. Segmentation is driven by prediction error at event transitions.',
    },
    {
      model:
        'Default Mode Network Narrative Construction (Raichle et al. 2001; Hassabis & Maguire 2007)',
      description:
        'The DMN, particularly medial PFC and posterior cingulate, constructs self-referential narratives from episodic memory. The DMN is active during rest and mind-wandering, suggesting continuous narrative reconstruction.',
    },
    {
      model:
        'Schema-Consistent Reconstruction (Bartlett 1932; Loftus & Palmer 1974)',
      description:
        'Human memory reconstruction is not veridical replay but editorial reconstruction shaped by schemas and current context. Bartlett\u2019s "War of the Ghosts" experiments showed systematic distortion toward cultural schemas.',
    },
    {
      model: 'Event Sourcing (software architecture)',
      description:
        'An append-only event log (trace source) is projected through different read models (editorial strategies) to produce different views of the same history. The system\u2019s "identity" is not in the events but in the projection.',
    },
    {
      model:
        'Dennett\u2019s Multiple Drafts Model (Dennett 1991, Consciousness Explained)',
      description:
        'There is no single narrative stream of consciousness but multiple parallel editorial processes that produce different "drafts" of experience. The self is the "center of narrative gravity" \u2014 a useful abstraction, not a thing.',
    },
  ],
  relatedPatterns: [
    'Memory Consolidation Loop',
    'Heterophenomenological Observer',
    'Pandemonium Engine',
    'Global Workspace Broadcast',
    'Predictive Loop',
    'Adaptive Repertoire',
    'Neuromodulatory Dial',
  ],
};
