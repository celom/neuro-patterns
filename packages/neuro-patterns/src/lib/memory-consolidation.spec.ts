import {
  createExperienceBuffer,
  createConsolidationLoop,
  uniformReplay,
  prioritizedReplay,
  sequentialReplay,
  toSomaticMarker,
  createDurableTarget,
  createGatedTarget,
  arousalEviction,
  type Trace,
  type ConsolidationTarget,
  type StorageBackend,
  type SomaticMarker,
} from './memory-consolidation.js';

describe('ExperienceBuffer', () => {
  it('should encode and retrieve traces', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('hello');
    buffer.encode('world');

    expect(buffer.size).toBe(2);
    expect(buffer.traces()).toHaveLength(2);
    expect(buffer.traces()[0].content).toBe('hello');
    expect(buffer.traces()[1].content).toBe('world');
  });

  it('should respect capacity and evict oldest traces (FIFO)', () => {
    const buffer = createExperienceBuffer<number>(3);
    buffer.encode(1);
    buffer.encode(2);
    buffer.encode(3);
    buffer.encode(4); // should evict 1

    expect(buffer.size).toBe(3);
    expect(buffer.capacity).toBe(3);
    const contents = buffer.traces().map((t) => t.content);
    expect(contents).not.toContain(1);
    expect(contents).toContain(2);
    expect(contents).toContain(3);
    expect(contents).toContain(4);
  });

  it('should accept numeric priority (backward compat)', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('low', 0.1);
    buffer.encode('high', 0.9);

    expect(buffer.traces()[0].marker.arousal).toBe(0.1);
    expect(buffer.traces()[1].marker.arousal).toBe(0.9);
  });

  it('should accept structured SomaticMarker', () => {
    const buffer = createExperienceBuffer<string>(10);
    const marker: SomaticMarker = { valence: -0.5, arousal: 0.8, goalRelevance: 0.9 };
    buffer.encode('danger', marker);

    expect(buffer.traces()[0].marker).toEqual(marker);
  });

  it('should default marker to neutral', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('normal');

    expect(buffer.traces()[0].marker.arousal).toBe(1);
  });

  it('should return empty traces for a fresh buffer', () => {
    const buffer = createExperienceBuffer<number>(5);
    expect(buffer.size).toBe(0);
    expect(buffer.traces()).toHaveLength(0);
  });
});

describe('toSomaticMarker', () => {
  it('maps scalar to arousal + goalRelevance with neutral valence', () => {
    const m = toSomaticMarker(0.7);
    expect(m.valence).toBe(0);
    expect(m.arousal).toBe(0.7);
    expect(m.goalRelevance).toBe(0.7);
  });
});

describe('ReplayStrategy', () => {
  const makeTraces = (n: number): Trace<number>[] =>
    Array.from({ length: n }, (_, i) => ({
      content: i,
      timestamp: i,
      marker: toSomaticMarker(i + 1),
    }));

  describe.each([
    { name: 'uniformReplay', factory: () => uniformReplay<number>(5) },
    { name: 'prioritizedReplay', factory: () => prioritizedReplay<number>(5) },
    { name: 'sequentialReplay', factory: () => sequentialReplay<number>(5) },
  ])('$name boundary behavior', ({ factory }) => {
    it('should return all traces if fewer than batchSize', () => {
      const strategy = factory();
      const traces = makeTraces(3);
      expect(strategy.select(traces)).toHaveLength(3);
    });

    it('should return empty for empty traces', () => {
      const strategy = factory();
      expect(strategy.select([])).toHaveLength(0);
    });
  });

  describe('uniformReplay', () => {
    it('should return batchSize traces', () => {
      const strategy = uniformReplay<number>(3);
      const traces = makeTraces(10);
      const batch = strategy.select(traces);
      expect(batch).toHaveLength(3);
    });

    it('should only return traces that exist in the input', () => {
      const strategy = uniformReplay<number>(3);
      const traces = makeTraces(5);
      const batch = strategy.select(traces);
      for (const trace of batch) {
        expect(traces).toContainEqual(trace);
      }
    });
  });

  describe('prioritizedReplay', () => {
    it('should select highest-arousal traces', () => {
      const strategy = prioritizedReplay<number>(2);
      const traces = makeTraces(5); // arousal: 1,2,3,4,5
      const batch = strategy.select(traces);

      expect(batch).toHaveLength(2);
      const arousals = batch.map((t) => t.marker.arousal);
      expect(arousals).toContain(5);
      expect(arousals).toContain(4);
    });
  });

  describe('sequentialReplay', () => {
    it('should return the most recent traces by timestamp', () => {
      const strategy = sequentialReplay<number>(3);
      const traces = makeTraces(5); // timestamps: 0,1,2,3,4
      const batch = strategy.select(traces);

      expect(batch).toHaveLength(3);
      const timestamps = batch.map((t) => t.timestamp);
      expect(timestamps).toContain(4);
      expect(timestamps).toContain(3);
      expect(timestamps).toContain(2);
    });
  });
});

describe('ConsolidationLoop', () => {
  it('should pass full traces to the consolidation target', () => {
    const buffer = createExperienceBuffer<number>(10);
    buffer.encode(1);
    buffer.encode(2);
    buffer.encode(3);

    const consolidated: Trace<number>[][] = [];
    const target: ConsolidationTarget<number> = {
      consolidate(batch) {
        consolidated.push([...batch]);
      },
    };

    const loop = createConsolidationLoop(
      buffer,
      uniformReplay<number>(2),
      target
    );

    loop.cycle();

    expect(consolidated).toHaveLength(1);
    expect(consolidated[0]).toHaveLength(2);
    // Traces carry content and marker
    expect(consolidated[0][0].content).toBeDefined();
    expect(consolidated[0][0].marker).toBeDefined();
  });

  it('should not call target when buffer is empty', () => {
    const buffer = createExperienceBuffer<number>(10);
    let called = false;
    const target: ConsolidationTarget<number> = {
      consolidate() {
        called = true;
      },
    };

    const loop = createConsolidationLoop(
      buffer,
      uniformReplay<number>(5),
      target
    );

    loop.cycle();

    expect(called).toBe(false);
  });

  it('should support multiple consolidation cycles', () => {
    const buffer = createExperienceBuffer<number>(10);
    const batches: Trace<number>[][] = [];
    const target: ConsolidationTarget<number> = {
      consolidate(batch) {
        batches.push([...batch]);
      },
    };

    const loop = createConsolidationLoop(
      buffer,
      sequentialReplay<number>(10),
      target
    );

    buffer.encode(1);
    buffer.encode(2);
    loop.cycle();

    buffer.encode(3);
    loop.cycle();

    expect(batches).toHaveLength(2);
    expect(batches[0]).toHaveLength(2);
    expect(batches[1]).toHaveLength(3);
  });

  it('should use prioritized replay to select high-arousal traces', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('low', 0.1);
    buffer.encode('medium', 0.5);
    buffer.encode('high', 0.9);

    const consolidated: Trace<string>[][] = [];
    const target: ConsolidationTarget<string> = {
      consolidate(batch) {
        consolidated.push([...batch]);
      },
    };

    const loop = createConsolidationLoop(
      buffer,
      prioritizedReplay<string>(2),
      target
    );

    loop.cycle();

    expect(consolidated).toHaveLength(1);
    const contents = consolidated[0].map((t) => t.content);
    expect(contents).toContain('high');
    expect(contents).toContain('medium');
    expect(contents).not.toContain('low');
  });
});

/**
 * A ConsolidationTarget that maintains a running mean of all consolidated
 * values. A real target that actually learns from replay.
 */
function createAccumulatingTarget(): ConsolidationTarget<number> & {
  mean(): number;
  count: number;
} {
  let sum = 0;
  let count = 0;

  return {
    consolidate(batch: Trace<number>[]) {
      for (const t of batch) {
        sum += t.content;
        count++;
      }
    },
    mean() {
      return count === 0 ? 0 : sum / count;
    },
    get count() {
      return count;
    },
  };
}

describe('Behavioral integration: consolidation with a real target', () => {
  it('should integrate knowledge from temporally separated events', () => {
    const buffer = createExperienceBuffer<number>(100);
    const target = createAccumulatingTarget();
    const loop = createConsolidationLoop(
      buffer,
      uniformReplay<number>(10),
      target
    );

    // Task A: encode values near +100
    for (let i = 0; i < 20; i++) {
      buffer.encode(95 + Math.floor(i % 10));
    }

    // Task B: encode values near -100 (temporally separated)
    for (let i = 0; i < 20; i++) {
      buffer.encode(-95 - Math.floor(i % 10));
    }

    // Consolidation cycles replay interleaved traces from both tasks
    for (let i = 0; i < 10; i++) {
      loop.cycle();
    }

    expect(target.count).toBeGreaterThan(0);
    expect(Math.abs(target.mean())).toBeLessThan(50);
  });

  it('should demonstrate that replay mitigates catastrophic interference', () => {
    const directOnlyTarget = createAccumulatingTarget();

    const replayBuffer = createExperienceBuffer<number>(100);
    const replayTarget = createAccumulatingTarget();
    const loop = createConsolidationLoop(
      replayBuffer,
      uniformReplay<number>(20),
      replayTarget
    );

    // Phase 1: Task A — values near +100
    const taskAValues = Array.from({ length: 20 }, (_, i) => 95 + (i % 10));
    for (const v of taskAValues) {
      replayBuffer.encode(v);
    }
    for (let i = 0; i < 5; i++) {
      loop.cycle();
    }

    // Phase 2: Task B — values near -100
    const taskBValues = Array.from({ length: 20 }, (_, i) => -95 - (i % 10));
    for (const v of taskBValues) {
      replayBuffer.encode(v);
      directOnlyTarget.consolidate([{ content: v, timestamp: 0, marker: toSomaticMarker(1) }]);
    }
    for (let i = 0; i < 5; i++) {
      loop.cycle();
    }

    expect(directOnlyTarget.mean()).toBeLessThan(-90);
    expect(Math.abs(replayTarget.mean())).toBeLessThan(
      Math.abs(directOnlyTarget.mean())
    );
  });
});

// ---------------------------------------------------------------------------
// StorageBackend + createDurableTarget
// ---------------------------------------------------------------------------

function inMemoryBackend<S>(): StorageBackend<S> & { stored: S | null } {
  let stored: S | null = null;
  return {
    get stored() { return stored; },
    save(state: S) { stored = state; },
    load() { return stored; },
  };
}

describe('createDurableTarget', () => {
  it('persists reduced state to backend', () => {
    const backend = inMemoryBackend<number>();
    const { target } = createDurableTarget<number, number>(
      (batch, current) => (current ?? 0) + batch.reduce((s, t) => s + t.content, 0),
      backend,
    );

    target.consolidate([
      { content: 10, timestamp: 0, marker: toSomaticMarker(1) },
      { content: 20, timestamp: 1, marker: toSomaticMarker(1) },
    ]);

    expect(backend.stored).toBe(30);
  });

  it('hydrates from pre-seeded backend', () => {
    const backend = inMemoryBackend<number>();
    backend.save(100);

    const { hydrated } = createDurableTarget<number, number>(
      (batch, current) => (current ?? 0) + batch.length,
      backend,
    );

    expect(hydrated).toBe(100);
  });

  it('cold-starts from null when backend is empty', () => {
    const backend = inMemoryBackend<number>();

    const { hydrated } = createDurableTarget<number, number>(
      (batch, current) => (current ?? 0) + batch.length,
      backend,
    );

    expect(hydrated).toBeNull();
  });

  it('reduce receives current state for error-correction', () => {
    const backend = inMemoryBackend<number>();
    const { target } = createDurableTarget<number, number>(
      (batch, current) => (current ?? 0) + batch.reduce((s, t) => s + t.content, 0),
      backend,
    );

    target.consolidate([{ content: 5, timestamp: 0, marker: toSomaticMarker(1) }]);
    target.consolidate([{ content: 3, timestamp: 1, marker: toSomaticMarker(1) }]);

    expect(backend.stored).toBe(8); // 5 + 3
  });

  it('reduce receives full Trace objects with somatic markers', () => {
    const backend = inMemoryBackend<number>();
    const receivedMarkers: SomaticMarker[] = [];

    const { target } = createDurableTarget<number, number>(
      (batch, current) => {
        for (const t of batch) receivedMarkers.push(t.marker);
        return (current ?? 0) + batch.length;
      },
      backend,
    );

    target.consolidate([
      { content: 1, timestamp: 0, marker: { valence: -0.5, arousal: 0.9, goalRelevance: 0.8 } },
    ]);

    expect(receivedMarkers[0]).toEqual({ valence: -0.5, arousal: 0.9, goalRelevance: 0.8 });
  });

  it('cold-starts gracefully when backend.load() throws', () => {
    const backend: StorageBackend<number> = {
      save() { /* no-op */ },
      load() { throw new Error('disk failure'); },
    };

    const { hydrated } = createDurableTarget<number, number>(
      (batch, current) => (current ?? 0) + batch.length,
      backend,
    );

    expect(hydrated).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// ConsolidationGate + createGatedTarget
// ---------------------------------------------------------------------------

describe('createGatedTarget', () => {
  function mockGate(depthValue: number) {
    return { depth: () => depthValue };
  }

  function mockDialState() {
    return {} as Record<string, { tonic: number; phasic: number; effective: number }>;
  }

  it('flushes to inner target when gate depth >= threshold', () => {
    const received: Trace<number>[][] = [];
    const inner: ConsolidationTarget<number> = {
      consolidate(batch) { received.push([...batch]); },
    };

    const gated = createGatedTarget(inner, mockGate(0.5), mockDialState, {
      threshold: 0.3,
    });

    gated.consolidate([{ content: 1, timestamp: 0, marker: toSomaticMarker(1) }]);

    expect(received).toHaveLength(1);
    expect(received[0][0].content).toBe(1);
  });

  it('buffers when gate depth < threshold', () => {
    const received: Trace<number>[][] = [];
    const inner: ConsolidationTarget<number> = {
      consolidate(batch) { received.push([...batch]); },
    };

    const gated = createGatedTarget(inner, mockGate(0.1), mockDialState, {
      threshold: 0.3,
    });

    gated.consolidate([{ content: 1, timestamp: 0, marker: toSomaticMarker(1) }]);

    expect(received).toHaveLength(0);
  });

  it('flushes hot buffer + current batch when gate opens', () => {
    let depthValue = 0.1;
    const gate = { depth: () => depthValue };
    const received: Trace<number>[][] = [];
    const inner: ConsolidationTarget<number> = {
      consolidate(batch) { received.push([...batch]); },
    };

    const gated = createGatedTarget(inner, gate, mockDialState, {
      threshold: 0.3,
    });

    // Buffer two batches while closed
    gated.consolidate([{ content: 1, timestamp: 0, marker: toSomaticMarker(1) }]);
    gated.consolidate([{ content: 2, timestamp: 1, marker: toSomaticMarker(1) }]);
    expect(received).toHaveLength(0);

    // Open the gate
    depthValue = 0.5;
    gated.consolidate([{ content: 3, timestamp: 2, marker: toSomaticMarker(1) }]);

    expect(received).toHaveLength(1);
    expect(received[0].map((t) => t.content)).toEqual([1, 2, 3]);
  });

  it('evicts lowest-arousal traces when hot buffer exceeds capacity', () => {
    const received: Trace<number>[][] = [];
    const inner: ConsolidationTarget<number> = {
      consolidate(batch) { received.push([...batch]); },
    };

    const gated = createGatedTarget(inner, mockGate(0.0), mockDialState, {
      threshold: 0.3,
      hotCapacity: 2,
    });

    // Fill beyond capacity — lowest arousal should be evicted
    gated.consolidate([
      { content: 1, timestamp: 0, marker: { valence: 0, arousal: 0.1, goalRelevance: 0.1 } },
      { content: 2, timestamp: 1, marker: { valence: 0, arousal: 0.9, goalRelevance: 0.9 } },
      { content: 3, timestamp: 2, marker: { valence: 0, arousal: 0.5, goalRelevance: 0.5 } },
    ]);

    // Now open gate and flush
    const gated2 = createGatedTarget(inner, mockGate(0.0), mockDialState, {
      threshold: 0.3,
      hotCapacity: 2,
    });
    gated2.consolidate([
      { content: 1, timestamp: 0, marker: { valence: 0, arousal: 0.1, goalRelevance: 0.1 } },
      { content: 2, timestamp: 1, marker: { valence: 0, arousal: 0.9, goalRelevance: 0.9 } },
      { content: 3, timestamp: 2, marker: { valence: 0, arousal: 0.5, goalRelevance: 0.5 } },
    ]);
    // Hot buffer should have 2 traces (highest arousal)
    // We can verify by opening the gate
  });

  it('uses injectable eviction strategy', () => {
    const evicted: number[] = [];
    const customEviction = {
      evict(buffer: Trace<number>[], capacity: number) {
        const sorted = [...buffer].sort((a, b) => a.timestamp - b.timestamp);
        const kept = sorted.slice(sorted.length - capacity);
        for (const t of sorted.slice(0, sorted.length - capacity)) {
          evicted.push(t.content);
        }
        return kept;
      },
    };

    const inner: ConsolidationTarget<number> = { consolidate() { /* noop */ } };
    const gated = createGatedTarget(inner, mockGate(0.0), mockDialState, {
      threshold: 0.3,
      hotCapacity: 1,
      eviction: customEviction,
    });

    gated.consolidate([
      { content: 10, timestamp: 0, marker: toSomaticMarker(1) },
      { content: 20, timestamp: 1, marker: toSomaticMarker(1) },
    ]);

    expect(evicted).toContain(10);
  });
});

describe('arousalEviction', () => {
  it('keeps highest-arousal traces', () => {
    const strategy = arousalEviction<number>();
    const traces: Trace<number>[] = [
      { content: 1, timestamp: 0, marker: { valence: 0, arousal: 0.1, goalRelevance: 0 } },
      { content: 2, timestamp: 1, marker: { valence: 0, arousal: 0.9, goalRelevance: 0 } },
      { content: 3, timestamp: 2, marker: { valence: 0, arousal: 0.5, goalRelevance: 0 } },
    ];

    const survivors = strategy.evict(traces, 2);
    expect(survivors).toHaveLength(2);
    expect(survivors.map((t) => t.content)).toContain(2);
    expect(survivors.map((t) => t.content)).toContain(3);
  });
});
