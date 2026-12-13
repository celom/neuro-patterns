import type {
  AfferentTransducer,
  AppraisalSignals,
  PredictiveLayer,
} from '@celom/neuro-patterns';
import {
  createConsolidationLoop,
  createDefaultDialConfig,
  createDialController,
  createExperienceBuffer,
  createPandemonium,
  createPredictiveHierarchy,
  createWorkspace,
  winnerTakeAll,
} from '@celom/neuro-patterns';
import {
  ALL_SLOTS,
  runAblationStudy,
  type AblationConfig,
  type PatternFactories,
  type PatternSlot,
} from './ablation.js';
import type { DomainAdapter } from './domain-adapter.js';

// ---------------------------------------------------------------------------
// Helpers (same as cognitive-loop.spec.ts)
// ---------------------------------------------------------------------------

/** Predicts its state, which starts at `initial`; `update` adds 0.1 × error. */
function numericLayer(initial: number): PredictiveLayer<number> {
  let state = initial;
  return {
    predict: (s: number) => s,
    computeError: (prediction: number, signal: number) => signal - prediction,
    update: (error: number) => {
      state += error * 0.1;
    },
    state: () => state,
  };
}

function countingAdapter(): DomainAdapter<number> & { outputs: number[] } {
  let counter = 0;
  const outputs: number[] = [];
  return {
    outputs,
    perceive: () => ++counter,
    act: (action: number) => outputs.push(action),
    magnitude: Math.abs,
  };
}

function transducerWithSalience(salience: number): AfferentTransducer<number> {
  return {
    transduce(): AppraisalSignals {
      return {
        drives: [
          {
            channel: 'dopamine',
            magnitude: 0.3,
            mode: 'phasic',
            source: 'test',
          },
        ],
        salience,
        demonModifiers: {},
        appraisalErrors: [],
      };
    },
    get lastDrafts() {
      return [];
    },
  };
}

/** Standard pattern factories for a numeric domain. */
function numericFactories(): PatternFactories<number> {
  return {
    transducer: () => transducerWithSalience(0.7),
    prediction: () => createPredictiveHierarchy([numericLayer(2.0)]),
    competition: () =>
      createPandemonium<number, number>(
        [
          { evaluate: (n: number) => ({ output: n + 100, strength: 0.8 }) },
          { evaluate: (n: number) => ({ output: n + 200, strength: 0.3 }) },
        ],
        winnerTakeAll(),
      ),
    workspace: () => createWorkspace<number>(),
    dial: () => createDialController(createDefaultDialConfig()),
    consolidation: () =>
      createConsolidationLoop(
        createExperienceBuffer<number>(50),
        { select: (traces) => [...traces] },
        {
          consolidate: () => {
            /* absorb */
          },
        },
      ),
  };
}

function makeConfig(
  overrides?: Partial<AblationConfig<number>>,
): AblationConfig<number> {
  return {
    adapter: countingAdapter,
    patterns: numericFactories(),
    ticks: 10,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ALL_SLOTS coverage', () => {
  it('contains 11 pattern slots', () => {
    expect(ALL_SLOTS).toHaveLength(11);
  });

  it('includes every topology builder slot', () => {
    const expected: PatternSlot[] = [
      'transducer',
      'prediction',
      'competition',
      'workspace',
      'dial',
      'observer',
      'narrative',
      'consolidation',
      'counterfactuals',
      'intentionalStance',
      'repertoire',
    ];
    for (const slot of expected) {
      expect(ALL_SLOTS).toContain(slot);
    }
  });
});

describe('runAblationStudy', () => {
  it('returns baseline with all active patterns', () => {
    const study = runAblationStudy(makeConfig());

    expect(study.baseline.configName).toBe('full');
    expect(study.baseline.removedSlots).toEqual([]);
    expect(study.baseline.traces).toHaveLength(10);
  });

  it('produces one ablation per active pattern slot', () => {
    const config = makeConfig();
    const activeCount = ALL_SLOTS.filter(
      (s) => config.patterns[s] !== undefined,
    ).length;
    const study = runAblationStudy(config);

    expect(study.ablations).toHaveLength(activeCount);
  });

  it('each ablation removes exactly one slot', () => {
    const study = runAblationStudy(makeConfig());

    for (const abl of study.ablations) {
      expect(abl.removedSlots).toHaveLength(1);
      expect(abl.configName).toBe(`no-${abl.removedSlots[0]}`);
    }
  });

  it('all metrics are finite numbers', () => {
    const study = runAblationStudy(makeConfig());

    const checkMetrics = (m: typeof study.baseline.metrics) => {
      for (const key of Object.keys(m) as (keyof typeof m)[]) {
        expect(typeof m[key]).toBe('number');
        expect(Number.isFinite(m[key])).toBe(true);
      }
    };

    checkMetrics(study.baseline.metrics);
    for (const abl of study.ablations) {
      checkMetrics(abl.metrics);
    }
  });

  it('traces have correct tick count for each config', () => {
    const study = runAblationStudy(makeConfig({ ticks: 5 }));

    expect(study.baseline.traces).toHaveLength(5);
    for (const abl of study.ablations) {
      expect(abl.traces).toHaveLength(5);
    }
  });
});

describe('metrics computation', () => {
  it('broadcastRate is non-zero when workspace + competition are active', () => {
    const study = runAblationStudy(makeConfig());
    expect(study.baseline.metrics.broadcastRate).toBeGreaterThan(0);
  });

  it('broadcastRate drops to 0 when workspace is removed', () => {
    const study = runAblationStudy(makeConfig());
    const noWorkspace = study.ablations.find(
      (a) => a.removedSlots[0] === 'workspace',
    );
    expect(noWorkspace).toBeDefined();
    expect(noWorkspace!.metrics.broadcastRate).toBe(0);
  });

  it('actionDrift is 0 for baseline', () => {
    const study = runAblationStudy(makeConfig());
    expect(study.baseline.metrics.actionDrift).toBe(0);
  });

  it('actionDrift is non-zero when removing impactful pattern', () => {
    const study = runAblationStudy(makeConfig());
    // Removing competition changes action selection
    const noCompetition = study.ablations.find(
      (a) => a.removedSlots[0] === 'competition',
    );
    expect(noCompetition).toBeDefined();
    expect(noCompetition!.metrics.actionDrift).toBeGreaterThan(0);
  });

  it('meanSalience reflects transducer appraisal', () => {
    const study = runAblationStudy(makeConfig());
    // With transducer active, salience should be ~0.7
    expect(study.baseline.metrics.meanSalience).toBeCloseTo(0.7, 1);

    // Without transducer, salience falls to default 0.5
    const noTransducer = study.ablations.find(
      (a) => a.removedSlots[0] === 'transducer',
    );
    expect(noTransducer!.metrics.meanSalience).toBeCloseTo(0.5, 1);
  });
});

describe('compare()', () => {
  it('returns one comparison per ablation', () => {
    const study = runAblationStudy(makeConfig());
    const comparisons = study.compare();
    expect(comparisons).toHaveLength(study.ablations.length);
  });

  it('deltas reflect difference from baseline', () => {
    const study = runAblationStudy(makeConfig());
    const comparisons = study.compare();

    for (const cmp of comparisons) {
      const abl = study.ablations.find((a) => a.removedSlots[0] === cmp.slot)!;
      expect(cmp.deltas.broadcastRate).toBeCloseTo(
        abl.metrics.broadcastRate - study.baseline.metrics.broadcastRate,
        10,
      );
      expect(cmp.deltas.meanSalience).toBeCloseTo(
        abl.metrics.meanSalience - study.baseline.metrics.meanSalience,
        10,
      );
    }
  });

  it('comparison slot names match ablation names', () => {
    const study = runAblationStudy(makeConfig());
    const comparisons = study.compare();

    for (const cmp of comparisons) {
      expect(study.ablations.some((a) => a.removedSlots[0] === cmp.slot)).toBe(
        true,
      );
    }
  });
});

describe('inputSequence mode', () => {
  it('feeds fixed input sequence to all configs', () => {
    const seq = [10, 20, 30, 40, 50];
    const study = runAblationStudy(
      makeConfig({ inputSequence: seq, ticks: 5 }),
    );

    // All configs see the same percepts
    for (const trace of study.baseline.traces) {
      expect(seq).toContain(trace.percept);
    }
    expect(study.baseline.traces.map((t) => t.percept)).toEqual(seq);
  });

  it('defaults ticks to inputSequence.length', () => {
    const seq = [10, 20, 30];
    const study = runAblationStudy(
      makeConfig({ inputSequence: seq, ticks: undefined }),
    );
    expect(study.baseline.traces).toHaveLength(3);
  });
});
