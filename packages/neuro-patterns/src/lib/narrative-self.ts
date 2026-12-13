import type { ConsolidationTarget, Trace } from './memory-consolidation.js';
import type { SelfReport } from './heterophenomenological-observer.js';

/** A segment of traces. Editorial strategies revise its `salience`. */
export interface Episode<T> {
  /**
   * `ep-<startTime>-<endTime>` from the built-in segmenters, so the same
   * traces yield the same id on every reconstruction.
   */
  readonly id: string;
  content: T;
  startTime: number;
  endTime: number;
  salience: number;
  /** Timestamps of the source traces. */
  sources: readonly number[];
  /** Labels compared by {@link tagCoherence}. */
  tags: readonly string[];
}

/** Derive an episode's tags from its traces. Injected into the built-in segmenters. */
export type Tagger<T> = (traces: readonly Trace<T>[]) => readonly string[];

/** Group traces into episodes. The only stage that reads raw traces. */
export interface SegmentationStrategy<T> {
  segment(traces: readonly Trace<T>[]): Episode<T>[];
}

/**
 * Turn segmented episodes into the trajectory. Must be a pure function of
 * the episodes. The built-ins, {@link recencyEditorial} and
 * {@link coherenceEditorial}, rescale salience and keep count and order.
 */
export interface EditorialStrategy<T> {
  compose(episodes: Episode<T>[]): Episode<T>[];
}

/** Result of one {@link NarrativeSelf.reconstruct}. */
export interface NarrativeState<T> {
  readonly trajectory: readonly Episode<T>[];
  /** Sum of the trajectory's saliences. */
  readonly totalSalience: number;
  /** Mean {@link CoherenceMetric} score over adjacent episodes; 1 for fewer than two. */
  readonly coherence: number;
  readonly reconstructedAt: number;
}

/** Score two adjacent episodes in [0, 1]; 1 is fully coherent. */
export interface CoherenceMetric<T> {
  score(a: Episode<T>, b: Episode<T>): number;
}

/**
 * Rebuilds a narrative from traces on demand. Instances with different
 * editorial strategies over one trace source yield different narratives.
 */
export interface NarrativeSelf<T> {
  reconstruct(): NarrativeState<T>;
  /** Latest reconstruction; `null` before the first. */
  readonly currentState: NarrativeState<T> | null;
  /** The configured editorial strategy. */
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

/**
 * Create a {@link NarrativeSelf}. Each `reconstruct` reads the trace
 * source, segments, composes, scores coherence, and replaces
 * `currentState`. Keeps no other state.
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

/**
 * Split time-ordered traces where consecutive timestamps differ by more
 * than `maxGap`. Episode content is `aggregate` of the trace contents;
 * salience is the mean arousal. Default `tagger`: no tags.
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
 * Split time-ordered traces before each trace whose `marker.arousal` is at
 * least `threshold`. Episode content is `aggregate` of the trace contents;
 * salience is the mean arousal. Default `tagger`: no tags.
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

/**
 * Scale each salience by `decayRate ^ (latestEndTime - endTime)`.
 * `decayRate` in (0, 1).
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
 * Scale each salience by `1 - (1 - c) * suppressionRate`, where `c` is the
 * mean `metric` score with its neighbours. `suppressionRate` in (0, 1).
 * Fewer than two episodes pass unchanged.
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

        const suppression = (1 - avgCoherence) * suppressionRate;
        return {
          ...ep,
          salience: ep.salience * (1 - suppression),
        };
      });
    },
  };
}

/**
 * Jaccard similarity of the episodes' tags; 1 when both are empty.
 * Episodes from a segmenter without a {@link Tagger} have no tags.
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

/**
 * Report the current coherence as a {@link SelfReport}, stamped with
 * `reconstructedAt`, for an Observer to compare against behaviour.
 * Confidence is the coherence, or 0 when total salience is not positive.
 * `null` before the first reconstruction.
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

/** Configuration for {@link narrativeAsConsolidationTarget}. */
export interface NarrativeConsolidationConfig<T> {
  narrative: NarrativeSelf<T>;
  onConsolidated?: (state: NarrativeState<T>) => void;
}

/**
 * A {@link ConsolidationTarget} that reconstructs the narrative on each
 * consolidation and passes the state to `onConsolidated`. Ignores the
 * replayed batch: the narrative reads its own trace source.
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
