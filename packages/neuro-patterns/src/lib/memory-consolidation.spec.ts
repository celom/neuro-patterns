import {
  createExperienceBuffer,
  createConsolidationLoop,
  uniformReplay,
  prioritizedReplay,
  sequentialReplay,
  type Trace,
  type ConsolidationTarget,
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

  it('should accept optional priority', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('low', 0.1);
    buffer.encode('high', 0.9);

    expect(buffer.traces()[0].priority).toBe(0.1);
    expect(buffer.traces()[1].priority).toBe(0.9);
  });

  it('should default priority to 1', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('normal');

    expect(buffer.traces()[0].priority).toBe(1);
  });

  it('should return empty traces for a fresh buffer', () => {
    const buffer = createExperienceBuffer<number>(5);
    expect(buffer.size).toBe(0);
    expect(buffer.traces()).toHaveLength(0);
  });
});

describe('ReplayStrategy', () => {
  const makeTraces = (n: number): Trace<number>[] =>
    Array.from({ length: n }, (_, i) => ({
      content: i,
      timestamp: i,
      priority: i + 1,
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
    it('should select highest-priority traces', () => {
      const strategy = prioritizedReplay<number>(2);
      const traces = makeTraces(5); // priorities: 1,2,3,4,5
      const batch = strategy.select(traces);

      expect(batch).toHaveLength(2);
      const priorities = batch.map((t) => t.priority);
      expect(priorities).toContain(5);
      expect(priorities).toContain(4);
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
  it('should pass replayed trace contents to the consolidation target', () => {
    const buffer = createExperienceBuffer<number>(10);
    buffer.encode(1);
    buffer.encode(2);
    buffer.encode(3);

    const consolidated: number[][] = [];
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
    const batches: number[][] = [];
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

  it('should use prioritized replay to select high-value traces', () => {
    const buffer = createExperienceBuffer<string>(10);
    buffer.encode('low', 0.1);
    buffer.encode('medium', 0.5);
    buffer.encode('high', 0.9);

    const consolidated: string[][] = [];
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
    expect(consolidated[0]).toContain('high');
    expect(consolidated[0]).toContain('medium');
    expect(consolidated[0]).not.toContain('low');
  });
});

/**
 * A ConsolidationTarget that maintains a running mean of all consolidated
 * values. Analogous to `createNumericLayer` in predictive-loop tests —
 * a real target that actually learns from replay.
 */
function createAccumulatingTarget(): ConsolidationTarget<number> & {
  mean(): number;
  count: number;
} {
  let sum = 0;
  let count = 0;

  return {
    consolidate(batch: number[]) {
      for (const value of batch) {
        sum += value;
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

    // The target should have integrated knowledge from both tasks:
    // its mean should be near zero (reflecting both +100 and -100 clusters),
    // NOT dominated by only the most recent task.
    expect(target.count).toBeGreaterThan(0);
    expect(Math.abs(target.mean())).toBeLessThan(50);
  });

  it('should demonstrate that replay mitigates catastrophic interference', () => {
    // Target A: receives only task B data directly (no replay of task A)
    const directOnlyTarget = createAccumulatingTarget();

    // Target B: receives interleaved replay of task A + task B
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
    // Consolidate task A into the replay target
    for (let i = 0; i < 5; i++) {
      loop.cycle();
    }

    // Phase 2: Task B — values near -100
    const taskBValues = Array.from({ length: 20 }, (_, i) => -95 - (i % 10));
    for (const v of taskBValues) {
      replayBuffer.encode(v);
      // Direct-only target sees only task B
      directOnlyTarget.consolidate([v]);
    }
    // Continue consolidation — replay now interleaves task A and task B traces
    for (let i = 0; i < 5; i++) {
      loop.cycle();
    }

    // The direct-only target has completely "forgotten" task A:
    // its mean is near -100 since it only ever saw task B data.
    expect(directOnlyTarget.mean()).toBeLessThan(-90);

    // The replay target retains knowledge of both tasks:
    // its mean reflects the mixture, staying closer to zero.
    expect(Math.abs(replayTarget.mean())).toBeLessThan(
      Math.abs(directOnlyTarget.mean())
    );
  });
});
