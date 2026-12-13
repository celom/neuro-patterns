import type { ConsolidationTarget, Trace } from './memory-consolidation.js';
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
  /**
   * The built-in segmenters derive it from the time span,
   * `ep-<startTime>-<endTime>`: the same traces yield the same id on
   * every reconstruction.
   */
  readonly id: string;
  content: T;
  startTime: number;
  endTime: number;
  salience: number;
  /** Timestamps of the traces the episode was built from. */
  sources: readonly number[];
  /** Labels compared by {@link tagCoherence}. */
  tags: readonly string[];
}

/**
 * Derives an episode's tags from the traces grouped into it.
 * Injected into the built-in segmenters.
 */
export type Tagger<T> = (traces: readonly Trace<T>[]) => readonly string[];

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
 * Core editorial process — maps segmented episodes to the trajectory.
 *
 * The built-in strategies, {@link recencyEditorial} and
 * {@link coherenceEditorial}, rescale each episode's salience and keep
 * the episodes' count and order.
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
  /**
   * Source of {@link NarrativeState.reconstructedAt}. Pass the clock that
   * stamps the traces to keep both on one time base. Default: `Date.now`.
   */
  clock?: () => number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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
  const clock = config.clock ?? Date.now;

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
        reconstructedAt: clock(),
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
 * @param tagger - Derives each episode's tags from its traces. Default: no tags.
 *
 * Brain mapping: Hippocampal event boundaries detected by temporal
 * discontinuity (Baldassano et al. 2017).
 */
export function temporalSegmentation<T>(
  maxGap: number,
  aggregate: (contents: T[]) => T,
  tagger?: Tagger<T>
): SegmentationStrategy<T> {
  return {
    segment(traces: readonly Trace<T>[]): Episode<T>[] {
      if (traces.length === 0) return [];

      const sorted = [...traces].sort((a, b) => a.timestamp - b.timestamp);
      const episodes: Episode<T>[] = [];
      let group: Trace<T>[] = [sorted[0]];

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].timestamp - sorted[i - 1].timestamp > maxGap) {
          episodes.push(groupToEpisode(group, aggregate, tagger));
          group = [sorted[i]];
        } else {
          group.push(sorted[i]);
        }
      }
      episodes.push(groupToEpisode(group, aggregate, tagger));

      return episodes;
    },
  };
}

/**
 * Segment traces based on salience spikes. A new episode begins at
 * each trace whose `marker.arousal` is at or above the threshold.
 *
 * @param threshold - Arousal level that triggers a new episode boundary.
 * @param aggregate - Combine trace contents within an episode into one value.
 * @param tagger - Derives each episode's tags from its traces. Default: no tags.
 *
 * Brain mapping: Amygdala-hippocampal tagging of salient events
 * (LaBar & Cabeza 2006).
 */
export function salienceSegmentation<T>(
  threshold: number,
  aggregate: (contents: T[]) => T,
  tagger?: Tagger<T>
): SegmentationStrategy<T> {
  return {
    segment(traces: readonly Trace<T>[]): Episode<T>[] {
      if (traces.length === 0) return [];

      const sorted = [...traces].sort((a, b) => a.timestamp - b.timestamp);
      const episodes: Episode<T>[] = [];
      let group: Trace<T>[] = [sorted[0]];

      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i].marker.arousal >= threshold) {
          episodes.push(groupToEpisode(group, aggregate, tagger));
          group = [sorted[i]];
        } else {
          group.push(sorted[i]);
        }
      }
      episodes.push(groupToEpisode(group, aggregate, tagger));

      return episodes;
    },
  };
}

/** Build an episode from a time-ordered group; salience is the mean arousal. */
function groupToEpisode<T>(
  group: Trace<T>[],
  aggregate: (contents: T[]) => T,
  tagger?: Tagger<T>
): Episode<T> {
  const startTime = group[0].timestamp;
  const endTime = group[group.length - 1].timestamp;
  const meanArousal =
    group.reduce((s, t) => s + t.marker.arousal, 0) / group.length;
  return {
    id: `ep-${startTime}-${endTime}`,
    content: aggregate(group.map((t) => t.content)),
    startTime,
    endTime,
    salience: meanArousal,
    sources: group.map((t) => t.timestamp),
    tags: tagger ? tagger(group) : [],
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
 * (vacuously coherent). Episodes from a segmenter without a
 * {@link Tagger} have no tags.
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
 * The report's timestamp is the state's `reconstructedAt`.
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
): ConsolidationTarget<T> {
  return {
    consolidate(): void {
      const state = config.narrative.reconstruct();
      if (config.onConsolidated) {
        config.onConsolidated(state);
      }
    },
  };
}
