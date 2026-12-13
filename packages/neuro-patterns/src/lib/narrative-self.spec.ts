import { createExperienceBuffer, toSomaticMarker, type Trace } from './memory-consolidation.js';
import {
  createObserver,
  absoluteDivergence,
} from './heterophenomenological-observer.js';
import {
  createNarrativeSelf,
  temporalSegmentation,
  salienceSegmentation,
  recencyEditorial,
  coherenceEditorial,
  tagCoherence,
  narrativeAsSelfReport,
  narrativeAsConsolidationTarget,
  type Episode,
  type EditorialStrategy,
} from './narrative-self.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

/** Create a simple numeric trace. */
function trace(content: number, timestamp: number, priority = 1): Trace<number> {
  return { content, timestamp, marker: toSomaticMarker(priority) };
}

/** Sum aggregator for numeric traces. */
function sumAggregate(contents: number[]): number {
  return contents.reduce((a, b) => a + b, 0);
}

/** Last-value aggregator for numeric traces. */
function lastAggregate(contents: number[]): number {
  return contents[contents.length - 1];
}

/** Tag a group of numeric traces by the parities of their contents. */
function parityTagger(traces: readonly Trace<number>[]): string[] {
  return [...new Set(traces.map((t) => (t.content % 2 === 0 ? 'even' : 'odd')))];
}

/** Create episodes with custom tags for coherence testing. */
function taggedEpisode(
  id: string,
  tags: string[],
  salience = 1,
  startTime = 0,
  endTime = 1
): Episode<number> {
  return {
    id,
    content: 0,
    startTime,
    endTime,
    salience,
    sources: [startTime],
    tags,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Narrative Self Aggregator', () => {
  // -----------------------------------------------------------------------
  // Temporal segmentation
  // -----------------------------------------------------------------------
  describe('temporalSegmentation', () => {
    it('groups consecutive traces within maxGap into one episode', () => {
      const seg = temporalSegmentation(5, lastAggregate);
      const traces = [trace(10, 0), trace(20, 2), trace(30, 4)];
      const episodes = seg.segment(traces);

      expect(episodes).toHaveLength(1);
      expect(episodes[0].content).toBe(30);
      expect(episodes[0].startTime).toBe(0);
      expect(episodes[0].endTime).toBe(4);
    });

    it('creates boundary at large temporal gap', () => {
      const seg = temporalSegmentation(5, lastAggregate);
      const traces = [
        trace(10, 0),
        trace(20, 2),
        // gap of 10 > maxGap of 5
        trace(30, 12),
        trace(40, 14),
      ];
      const episodes = seg.segment(traces);

      expect(episodes).toHaveLength(2);
      expect(episodes[0].endTime).toBe(2);
      expect(episodes[1].startTime).toBe(12);
    });

    it('returns empty array for empty input', () => {
      const seg = temporalSegmentation(5, lastAggregate);
      expect(seg.segment([])).toEqual([]);
    });

    it('derives each episode\'s tags from its traces with the injected tagger', () => {
      const seg = temporalSegmentation(5, lastAggregate, parityTagger);
      const episodes = seg.segment([trace(1, 0), trace(3, 2), trace(4, 12)]);

      expect(episodes.map((e) => e.tags)).toEqual([['odd'], ['even']]);
    });

    it('leaves tags empty without a tagger', () => {
      const seg = temporalSegmentation(5, lastAggregate);
      const episodes = seg.segment([trace(1, 0), trace(4, 12)]);

      expect(episodes.map((e) => e.tags)).toEqual([[], []]);
    });

    it('derives episode ids from the time span', () => {
      const seg = temporalSegmentation(5, lastAggregate);
      const traces = [trace(10, 0), trace(20, 2), trace(30, 12)];

      expect(seg.segment(traces).map((e) => e.id)).toEqual(['ep-0-2', 'ep-12-12']);
    });
  });

  // -----------------------------------------------------------------------
  // Salience segmentation
  // -----------------------------------------------------------------------
  describe('salienceSegmentation', () => {
    it('groups traces until a high-priority trace triggers a boundary', () => {
      const seg = salienceSegmentation(5, lastAggregate);
      const traces = [
        trace(10, 0, 1),
        trace(20, 1, 1),
        trace(30, 2, 1),
      ];
      const episodes = seg.segment(traces);

      expect(episodes).toHaveLength(1);
    });

    it('creates boundary on priority spike', () => {
      const seg = salienceSegmentation(5, lastAggregate);
      const traces = [
        trace(10, 0, 1),
        trace(20, 1, 1),
        trace(30, 2, 8), // spike
        trace(40, 3, 1),
      ];
      const episodes = seg.segment(traces);

      expect(episodes).toHaveLength(2);
      expect(episodes[0].endTime).toBe(1);
      expect(episodes[1].startTime).toBe(2);
    });

    it('derives each episode\'s tags from its traces with the injected tagger', () => {
      const seg = salienceSegmentation(5, lastAggregate, parityTagger);
      const episodes = seg.segment([trace(1, 0, 1), trace(2, 1, 8), trace(4, 2, 1)]);

      expect(episodes.map((e) => e.tags)).toEqual([['odd'], ['even']]);
    });
  });

  // -----------------------------------------------------------------------
  // Recency editorial
  // -----------------------------------------------------------------------
  describe('recencyEditorial', () => {
    it('recent episodes have higher salience', () => {
      const editorial = recencyEditorial<number>(0.9);
      const episodes: Episode<number>[] = [
        { id: '1', content: 10, startTime: 0, endTime: 1, salience: 1, sources: [0], tags: [] },
        { id: '2', content: 20, startTime: 5, endTime: 6, salience: 1, sources: [5], tags: [] },
        { id: '3', content: 30, startTime: 10, endTime: 11, salience: 1, sources: [10], tags: [] },
      ];

      const result = editorial.compose(episodes);

      // Most recent (endTime=11) should have highest salience
      expect(result[2].salience).toBeGreaterThan(result[1].salience);
      expect(result[1].salience).toBeGreaterThan(result[0].salience);
    });

    it('old episodes are suppressed', () => {
      const editorial = recencyEditorial<number>(0.5);
      const episodes: Episode<number>[] = [
        { id: '1', content: 10, startTime: 0, endTime: 0, salience: 1, sources: [0], tags: [] },
        { id: '2', content: 20, startTime: 10, endTime: 10, salience: 1, sources: [10], tags: [] },
      ];

      const result = editorial.compose(episodes);

      // Old episode (t=0, distance=10) should be heavily suppressed: 1 * 0.5^10 ≈ 0.001
      expect(result[0].salience).toBeLessThan(0.01);
      // Recent episode should retain full salience: 1 * 0.5^0 = 1
      expect(result[1].salience).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // Coherence editorial
  // -----------------------------------------------------------------------
  describe('coherenceEditorial', () => {
    it('suppresses incoherent episodes', () => {
      const metric = tagCoherence<number>();
      const editorial = coherenceEditorial(metric, 0.8);

      // ep0 and ep1 are coherent (same tags), ep2 is incoherent with neighbors, ep3 is coherent with ep2's tags won't help
      const episodes: Episode<number>[] = [
        { id: '1', content: 10, startTime: 0, endTime: 1, salience: 1, sources: [0], tags: ['a', 'b'] },
        { id: '2', content: 20, startTime: 2, endTime: 3, salience: 1, sources: [2], tags: ['a', 'b'] },
        { id: '3', content: 30, startTime: 4, endTime: 5, salience: 1, sources: [4], tags: ['x', 'y'] }, // incoherent with neighbors
        { id: '4', content: 40, startTime: 6, endTime: 7, salience: 1, sources: [6], tags: ['a', 'b'] },
      ];

      const result = editorial.compose(episodes);

      // ep2 (incoherent) should be more suppressed than ep0 and ep1 (coherent neighbors)
      expect(result[2].salience).toBeLessThan(result[0].salience);
      expect(result[2].salience).toBeLessThan(result[1].salience);
    });
  });

  // -----------------------------------------------------------------------
  // Tag coherence
  // -----------------------------------------------------------------------
  describe('tagCoherence', () => {
    it('computes Jaccard similarity correctly', () => {
      const metric = tagCoherence<number>();

      const a = taggedEpisode('a', ['x', 'y', 'z']);
      const b = taggedEpisode('b', ['x', 'y', 'w']);

      // intersection = {x, y} = 2, union = {x, y, z, w} = 4, Jaccard = 0.5
      expect(metric.score(a, b)).toBe(0.5);
    });

    it('returns 1 for identical tag sets', () => {
      const metric = tagCoherence<number>();
      const a = taggedEpisode('a', ['x', 'y']);
      const b = taggedEpisode('b', ['x', 'y']);
      expect(metric.score(a, b)).toBe(1);
    });

    it('returns 0 for disjoint tag sets', () => {
      const metric = tagCoherence<number>();
      const a = taggedEpisode('a', ['x']);
      const b = taggedEpisode('b', ['y']);
      expect(metric.score(a, b)).toBe(0);
    });

    it('returns 1 for two empty tag sets', () => {
      const metric = tagCoherence<number>();
      const a = taggedEpisode('a', []);
      const b = taggedEpisode('b', []);
      expect(metric.score(a, b)).toBe(1);
    });
  });

  // -----------------------------------------------------------------------
  // createNarrativeSelf
  // -----------------------------------------------------------------------
  describe('createNarrativeSelf', () => {
    it('basic pipeline: segment -> compose -> state', () => {
      const traces = [trace(10, 0), trace(20, 5), trace(30, 15)];
      const self = createNarrativeSelf({
        traceSource: () => traces,
        segmentation: temporalSegmentation(8, lastAggregate),
        editorial: recencyEditorial(0.5),
        coherence: tagCoherence(),
      });

      const state = self.reconstruct();

      // Episodes [0..5] and [15..15]; the older decays by 0.5^(15 - 5)
      expect(state.trajectory.map((e) => e.content)).toEqual([20, 30]);
      expect(state.totalSalience).toBe(1 + 0.5 ** 10);
      expect(state.coherence).toBe(1);
    });

    it('stamps reconstructedAt from the injected clock', () => {
      let now = 40;
      const self = createNarrativeSelf({
        traceSource: () => [trace(10, 0)],
        segmentation: temporalSegmentation(8, lastAggregate),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
        clock: () => now++,
      });

      expect(self.reconstruct().reconstructedAt).toBe(40);
      expect(self.reconstruct().reconstructedAt).toBe(41);
    });

    it('tagged episodes lower coherence and the salience of the disjoint episode', () => {
      // Buffer traces -> segmentation with a tagger -> coherence editorial.
      // Every trace reaches the arousal threshold, so each is its own episode.
      const buffer = createExperienceBuffer<number>(50);
      for (const content of [1, 3, 2, 5, 7]) {
        buffer.encode(content, 1);
      }

      const config = {
        traceSource: () => buffer.traces(),
        editorial: coherenceEditorial(tagCoherence<number>(), 0.5),
        coherence: tagCoherence<number>(),
      };
      const tagged = createNarrativeSelf({
        ...config,
        segmentation: salienceSegmentation(1, lastAggregate, parityTagger),
      }).reconstruct();
      const untagged = createNarrativeSelf({
        ...config,
        segmentation: salienceSegmentation(1, lastAggregate),
      }).reconstruct();

      expect(tagged.trajectory.map((e) => e.tags)).toEqual([
        ['odd'],
        ['odd'],
        ['even'],
        ['odd'],
        ['odd'],
      ]);
      // Mean neighbour coherence 1, 0.5, 0, 0.5, 1 at suppression rate 0.5
      expect(tagged.trajectory.map((e) => e.salience)).toEqual([1, 0.75, 0.5, 0.75, 1]);
      expect(tagged.coherence).toBe(0.5);

      expect(untagged.trajectory.map((e) => e.salience)).toEqual([1, 1, 1, 1, 1]);
      expect(untagged.coherence).toBe(1);
    });

    it('NarrativeState coherence computed correctly', () => {
      const traces = [trace(10, 0), trace(20, 1), trace(30, 2)];
      const self = createNarrativeSelf({
        traceSource: () => traces,
        segmentation: temporalSegmentation(0.5, lastAggregate), // each trace is its own episode
        editorial: {
          compose: (eps) => eps.map((e) => ({ ...e, tags: ['a'] })),
        },
        coherence: tagCoherence(),
      });

      const state = self.reconstruct();

      // All episodes have same tags → coherence = 1
      expect(state.coherence).toBe(1);
    });

    it('reconstruction is idempotent when traces unchanged', () => {
      const traces = [trace(10, 0), trace(20, 5), trace(30, 10)];
      const self = createNarrativeSelf({
        traceSource: () => traces,
        segmentation: temporalSegmentation(3, sumAggregate),
        editorial: { compose: (eps) => eps },
        coherence: tagCoherence(),
      });

      const state1 = self.reconstruct();
      const state2 = self.reconstruct();

      expect(state1.trajectory.map((e) => e.id)).toEqual(['ep-0-0', 'ep-5-5', 'ep-10-10']);
      expect(state2.trajectory).toEqual(state1.trajectory);
      expect(state2.totalSalience).toBe(state1.totalSalience);
      expect(state2.coherence).toBe(state1.coherence);
    });
  });

  // -----------------------------------------------------------------------
  // Multiple Drafts
  // -----------------------------------------------------------------------
  it('Multiple Drafts: two NarrativeSelves on same traces produce different states', () => {
    const traces = [
      trace(10, 0),
      trace(20, 5),
      trace(30, 15),
      trace(40, 16),
    ];

    const recencySelf = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(8, lastAggregate),
      editorial: recencyEditorial(0.5), // aggressive recency decay
      coherence: tagCoherence(),
    });

    const flatSelf = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(8, lastAggregate),
      editorial: { compose: (eps) => eps }, // no editorial modification
      coherence: tagCoherence(),
    });

    const recencyState = recencySelf.reconstruct();
    const flatState = flatSelf.reconstruct();

    // Both see same number of episodes but with different salience distributions
    expect(recencyState.trajectory.length).toBe(flatState.trajectory.length);
    // Total salience differs because recency decays older episodes
    expect(recencyState.totalSalience).not.toBe(flatState.totalSalience);
  });

  // -----------------------------------------------------------------------
  // Editorial revision
  // -----------------------------------------------------------------------
  it('different editorial strategy produces different trajectory', () => {
    const traces = [trace(10, 0), trace(20, 5), trace(30, 10)];

    const suppressiveEditorial: EditorialStrategy<number> = {
      compose(episodes) {
        // Kill salience of all but the last
        return episodes.map((e, i) => ({
          ...e,
          salience: i === episodes.length - 1 ? e.salience : 0,
        }));
      },
    };

    const selfA = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(3, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
    });

    const selfB = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(3, lastAggregate),
      editorial: suppressiveEditorial,
      coherence: tagCoherence(),
    });

    const stateA = selfA.reconstruct();
    const stateB = selfB.reconstruct();

    expect(stateA.totalSalience).toBeGreaterThan(stateB.totalSalience);
  });

  // -----------------------------------------------------------------------
  // Anti-Cartesian: works with opaque T
  // -----------------------------------------------------------------------
  it('editorial strategy works with opaque T (no content knowledge)', () => {
    // Use a completely opaque type — the editorial never inspects content
    interface Opaque {
      readonly _brand: unique symbol;
    }
    const opaque = (n: number) => ({ _brand: n }) as unknown as Opaque;

    const traces: Trace<Opaque>[] = [
      { content: opaque(1), timestamp: 0, marker: toSomaticMarker(1) },
      { content: opaque(2), timestamp: 5, marker: toSomaticMarker(1) },
      { content: opaque(3), timestamp: 15, marker: toSomaticMarker(1) },
    ];

    const self = createNarrativeSelf<Opaque>({
      traceSource: () => traces,
      segmentation: temporalSegmentation(8, (cs) => cs[cs.length - 1]),
      editorial: recencyEditorial(0.9),
      coherence: tagCoherence(),
    });

    const state = self.reconstruct();
    // Episodes [0..5] and [15..15]; the older decays by 0.9^(15 - 5)
    expect(state.trajectory.map((e) => e.id)).toEqual(['ep-0-5', 'ep-15-15']);
    expect(state.totalSalience).toBe(1 + 0.9 ** 10);
  });

  // -----------------------------------------------------------------------
  // Composition: Memory Consolidation buffer.traces() as traceSource
  // -----------------------------------------------------------------------
  it('composes with Memory Consolidation buffer as trace source', () => {
    const buffer = createExperienceBuffer<number>(50);
    buffer.encode(10, 1);
    buffer.encode(20, 1);
    buffer.encode(30, 2);

    const self = createNarrativeSelf({
      traceSource: () => buffer.traces(),
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
    });

    const state = self.reconstruct();
    // The buffer's default clock stamps 0, 1, 2: one episode within maxGap
    expect(state.trajectory.map((e) => [e.id, e.content])).toEqual([['ep-0-2', 30]]);
  });

  // -----------------------------------------------------------------------
  // Composition: narrativeAsSelfReport
  // -----------------------------------------------------------------------
  it('narrativeAsSelfReport produces valid SelfReport', () => {
    const traces = [trace(10, 0), trace(20, 5)];
    const self = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
      clock: () => 6,
    });

    // Before reconstruction, no report
    expect(narrativeAsSelfReport(self)).toBeNull();

    self.reconstruct();

    // One episode: coherence 1, stamped by the narrative's clock
    expect(narrativeAsSelfReport(self)).toEqual({
      content: 1,
      source: 'narrative-self',
      timestamp: 6,
      confidence: 1,
    });
  });

  it('narrative report shares the trace time base within an Observer time window', () => {
    // Buffer and narrative share one clock, so the report's timestamp is
    // comparable with an observation stamped on that clock.
    let now = 100;
    const clock = () => now++;
    const buffer = createExperienceBuffer<number>(50, clock);
    buffer.encode(10, 1);
    buffer.encode(20, 1);

    const self = createNarrativeSelf({
      traceSource: () => buffer.traces(),
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
      clock,
    });
    self.reconstruct();

    const observer = createObserver<number>({ strategy: absoluteDivergence(5) });
    observer.collectReport(narrativeAsSelfReport(self)!);
    observer.collectObservation({
      content: 0.25,
      probe: 'behavioral-consistency',
      timestamp: clock(),
    });

    expect(observer.detectDivergences().map((d) => d.magnitude)).toEqual([0.75]);
  });

  // -----------------------------------------------------------------------
  // Composition: Observer detects narrative coherence divergence
  // -----------------------------------------------------------------------
  it('Observer detects narrative coherence divergence', () => {
    const traces = [trace(10, 0), trace(20, 5)];
    const self = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
    });

    self.reconstruct();
    const report = narrativeAsSelfReport(self)!;

    const observer = createObserver<number>({
      strategy: absoluteDivergence(1_000_000), // wide time window
    });

    observer.collectReport(report);
    // External observation: behavioral consistency is low
    observer.collectObservation({
      content: 0.1,
      probe: 'behavioral-consistency',
      timestamp: report.timestamp,
    });

    const divergences = observer.detectDivergences();
    // Narrative says coherence=1, behavior says 0.1 → divergence detected
    expect(divergences.map((d) => d.magnitude)).toEqual([0.9]);
  });

  // -----------------------------------------------------------------------
  // Composition: narrativeAsConsolidationTarget
  // -----------------------------------------------------------------------
  it('narrativeAsConsolidationTarget triggers reconstruction', () => {
    let reconstructed = false;
    const traces = [trace(10, 0), trace(20, 5)];

    const self = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: { compose: (eps) => eps },
      coherence: tagCoherence(),
    });

    const target = narrativeAsConsolidationTarget({
      narrative: self,
      onConsolidated: () => {
        reconstructed = true;
      },
    });

    target.consolidate([]);
    expect(reconstructed).toBe(true);
    expect(self.currentState).not.toBeNull();
  });

  // -----------------------------------------------------------------------
  // Episode salience fully revisable
  // -----------------------------------------------------------------------
  it('episode salience can reach zero (fully revisable)', () => {
    const zeroing: EditorialStrategy<number> = {
      compose(episodes) {
        return episodes.map((e) => ({ ...e, salience: 0 }));
      },
    };

    const traces = [trace(10, 0), trace(20, 5)];
    const self = createNarrativeSelf({
      traceSource: () => traces,
      segmentation: temporalSegmentation(10, lastAggregate),
      editorial: zeroing,
      coherence: tagCoherence(),
    });

    const state = self.reconstruct();
    expect(state.totalSalience).toBe(0);
    for (const ep of state.trajectory) {
      expect(ep.salience).toBe(0);
    }
  });
});
