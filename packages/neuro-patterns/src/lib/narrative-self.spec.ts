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
  _resetEpisodeCounter,
  NARRATIVE_SELF,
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
  beforeEach(() => {
    _resetEpisodeCounter();
  });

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
        editorial: recencyEditorial(0.9),
        coherence: tagCoherence(),
      });

      const state = self.reconstruct();

      expect(state.trajectory.length).toBeGreaterThan(0);
      expect(state.totalSalience).toBeGreaterThan(0);
      expect(state.coherence).toBeGreaterThanOrEqual(0);
      expect(state.coherence).toBeLessThanOrEqual(1);
      expect(state.reconstructedAt).toBeGreaterThan(0);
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
      _resetEpisodeCounter(); // ensure deterministic IDs
      const state2 = self.reconstruct();

      expect(state1.trajectory.length).toBe(state2.trajectory.length);
      expect(state1.totalSalience).toBe(state2.totalSalience);
      expect(state1.coherence).toBe(state2.coherence);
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
    expect(state.trajectory.length).toBeGreaterThan(0);
    expect(state.totalSalience).toBeGreaterThan(0);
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
    expect(state.trajectory.length).toBeGreaterThan(0);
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
    });

    // Before reconstruction, no report
    expect(narrativeAsSelfReport(self)).toBeNull();

    self.reconstruct();
    const report = narrativeAsSelfReport(self);

    expect(report).not.toBeNull();
    expect(report!.content).toBeGreaterThanOrEqual(0);
    expect(report!.content).toBeLessThanOrEqual(1);
    expect(report!.source).toBe('narrative-self');
    expect(report!.timestamp).toBeGreaterThan(0);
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
    expect(divergences.length).toBeGreaterThan(0);
    expect(divergences[0].magnitude).toBeGreaterThan(0);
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
  // Pattern descriptor
  // -----------------------------------------------------------------------
  it('pattern descriptor has all required fields', () => {
    expect(NARRATIVE_SELF.name).toBe('Narrative Self Aggregator');
    expect(NARRATIVE_SELF.intent).toBeTruthy();
    expect(NARRATIVE_SELF.motivation).toBeTruthy();
    expect(Object.keys(NARRATIVE_SELF.participants)).toHaveLength(6);
    expect(NARRATIVE_SELF.collaborations.length).toBeGreaterThan(0);
    expect(NARRATIVE_SELF.consequences.benefits.length).toBeGreaterThan(0);
    expect(NARRATIVE_SELF.consequences.liabilities.length).toBeGreaterThan(0);
    expect(NARRATIVE_SELF.knownUses.length).toBeGreaterThan(0);
    expect(NARRATIVE_SELF.relatedPatterns.length).toBeGreaterThan(0);
  });

  // -----------------------------------------------------------------------
  // relatedPatterns
  // -----------------------------------------------------------------------
  it('relatedPatterns includes existing patterns and Neuromodulatory Dial', () => {
    const expected = [
      'Memory Consolidation Loop',
      'Heterophenomenological Observer',
      'Pandemonium Engine',
      'Global Workspace Broadcast',
      'Predictive Loop',
      'Adaptive Repertoire',
      'Neuromodulatory Dial',
    ];
    for (const name of expected) {
      expect(NARRATIVE_SELF.relatedPatterns).toContain(name);
    }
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
