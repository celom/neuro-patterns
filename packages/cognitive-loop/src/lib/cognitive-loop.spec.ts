import type {
  AfferentTransducer,
  AppraisalSignals,
  CounterfactualEngine,
  Divergence,
  GenerationContext,
  Pandemonium,
  PredictiveLayer,
} from '@celom/neuro-patterns';
import {
  absoluteDivergence,
  createConsolidationLoop,
  createDefaultDialConfig,
  createDialController,
  createExperienceBuffer,
  createObserver,
  createPandemonium,
  createPredictiveHierarchy,
  createRepertoire,
  createWorkspace,
  weightedAverageCrossCheck,
  winnerTakeAll,
} from '@celom/neuro-patterns';
import { createCognitiveLoop } from './cognitive-loop.js';
import { noopIntentionalStance, noopObserver } from './defaults.js';
import type { DomainAdapter } from './domain-adapter.js';
import { createTopology } from './topology.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Predicts its state, which starts at `initial`; `update` adds 0.1 × error. */
function numericLayer(initial: number): PredictiveLayer<number> {
  let state = initial;
  return {
    predict(s: number): number {
      return s;
    },
    computeError(prediction: number, signal: number): number {
      return signal - prediction;
    },
    update(error: number): void {
      state += error * 0.1;
    },
    state(): number {
      return state;
    },
  };
}

function countingAdapter(): DomainAdapter<number> & {
  inputs: number[];
  outputs: number[];
} {
  let counter = 0;
  const inputs: number[] = [];
  const outputs: number[] = [];
  return {
    inputs,
    outputs,
    perceive(): number {
      const v = ++counter;
      inputs.push(v);
      return v;
    },
    act(action: number): void {
      outputs.push(action);
    },
    magnitude: Math.abs,
  };
}

function fixedAdapter(
  value: number,
): DomainAdapter<number> & { outputs: number[] } {
  const outputs: number[] = [];
  return {
    outputs,
    perceive: () => value,
    act: (action: number) => outputs.push(action),
    magnitude: Math.abs,
  };
}

/** Pandemonium that returns no bids — nothing survives inhibition. */
function emptyPandemonium(): Pandemonium<number, number> {
  return {
    compete: () => [],
    competeWithTrace: () => ({
      rawBids: [],
      selected: [],
      suppressed: [],
    }),
  };
}

/** Transducer that produces drives with known salience. */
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

// ---------------------------------------------------------------------------
// Action selection priority chain
// ---------------------------------------------------------------------------

describe('action selection priority chain', () => {
  it('action is the broadcast winner when workspace ignites', () => {
    const adapter = fixedAdapter(5);
    // Demon produces output=50, strength=0.9 — will win workspace
    const pandemonium = createPandemonium<number, number>(
      [{ evaluate: (n: number) => ({ output: n * 10, strength: 0.9 }) }],
      winnerTakeAll(),
    );
    const workspace = createWorkspace<number>();

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withCompetition(pandemonium)
        .withWorkspace(workspace)
        .build(),
    );

    const trace = loop.tick();

    // Broadcast winner (50 or 5 depending on salience) becomes the action
    expect(trace.broadcast).not.toBeNull();
    expect(trace.action).toBe(trace.broadcast!.content);
    expect(adapter.outputs[0]).toBe(trace.action);
  });

  it('action falls back to competition bid when no broadcast', () => {
    const adapter = fixedAdapter(5);
    // Demon produces output=50 — but no workspace to broadcast through
    const pandemonium = createPandemonium<number, number>(
      [{ evaluate: (n: number) => ({ output: n * 10, strength: 0.9 }) }],
      winnerTakeAll(),
    );
    // Default workspace ignite() returns null — no broadcast

    const loop = createCognitiveLoop(
      createTopology(adapter).withCompetition(pandemonium).build(),
    );

    const trace = loop.tick();

    expect(trace.broadcast).toBeNull();
    expect(trace.action).toBe(50);
  });

  it('action falls back to prediction when no competition bids', () => {
    const adapter = fixedAdapter(5);
    // Prediction: layer at state 3 predicts 3, then moves toward 5
    const hierarchy = createPredictiveHierarchy([numericLayer(3.0)]);

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withCompetition(emptyPandemonium())
        .withPrediction(hierarchy)
        .build(),
    );

    const trace = loop.tick();

    expect(trace.broadcast).toBeNull();
    expect(trace.competitionTrace!.selected).toHaveLength(0);
    expect(trace.action).toBe(trace.prediction);
    expect(trace.action).not.toBe(5); // not the raw percept
  });

  it('action falls back to raw percept when nothing else fires', () => {
    const adapter = fixedAdapter(5);
    // No competition bids, prediction = percept (noop hierarchy)

    const loop = createCognitiveLoop(
      createTopology(adapter).withCompetition(emptyPandemonium()).build(),
    );

    const trace = loop.tick();

    expect(trace.broadcast).toBeNull();
    expect(trace.competitionTrace!.selected).toHaveLength(0);
    expect(trace.action).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// Perceive / act cycle
// ---------------------------------------------------------------------------

describe('perceive-act cycle', () => {
  it('perceives sequentially and enacts each action', () => {
    const adapter = countingAdapter();
    const loop = createCognitiveLoop(createTopology(adapter).build());

    const traces = loop.run(3);

    expect(adapter.inputs).toEqual([1, 2, 3]);
    expect(adapter.outputs).toHaveLength(3);
    // Each action was enacted exactly once per tick
    traces.forEach((t, i) => {
      expect(adapter.outputs[i]).toBe(t.action);
    });
  });

  it('tracks tick count correctly across runs', () => {
    const adapter = countingAdapter();
    const loop = createCognitiveLoop(createTopology(adapter).build());

    expect(loop.tickCount).toBe(0);
    loop.tick();
    expect(loop.tickCount).toBe(1);
    loop.run(4);
    expect(loop.tickCount).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// Transducer drives flow into dial
// ---------------------------------------------------------------------------

describe('transducer-to-dial flow', () => {
  it('transducer drives are applied to dial state each tick', () => {
    const adapter = fixedAdapter(5);
    const dial = createDialController(createDefaultDialConfig());
    const transducer = transducerWithSalience(0.8);

    const loop = createCognitiveLoop(
      createTopology(adapter).withDial(dial).withTransducer(transducer).build(),
    );

    const trace = loop.tick();

    // Dial state should be captured in trace
    expect(trace.modulatorState).toBeDefined();
    expect(trace.modulatorState!['dopamine']).toBeDefined();
    // Phasic drive was applied — dopamine phasic should be non-zero
    // (the transducer emits a phasic dopamine drive of magnitude 0.3)
    expect(trace.modulatorState!['dopamine'].phasic).not.toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Competition + broadcast
// ---------------------------------------------------------------------------

describe('competition and broadcast', () => {
  it('highest-strength demon wins workspace broadcast', () => {
    const adapter = fixedAdapter(5);
    const pandemonium = createPandemonium<number, number>(
      [
        { evaluate: (n: number) => ({ output: n * 10, strength: 0.9 }) },
        { evaluate: (n: number) => ({ output: n * 100, strength: 0.3 }) },
      ],
      winnerTakeAll(),
    );
    const workspace = createWorkspace<number>();

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withCompetition(pandemonium)
        .withWorkspace(workspace)
        .build(),
    );

    const trace = loop.tick();

    expect(trace.competitionTrace!.selected).toHaveLength(1);
    expect(trace.competitionTrace!.selected[0].output).toBe(50);
    expect(trace.competitionTrace!.suppressed).toHaveLength(1);
    expect(trace.competitionTrace!.suppressed[0].output).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// Consolidation across ticks
// ---------------------------------------------------------------------------

describe('memory consolidation', () => {
  it('accumulates percepts in buffer across ticks', () => {
    const adapter = countingAdapter();
    const buffer = createExperienceBuffer<number>(10);
    const consolidated: number[][] = [];

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withConsolidation(
          createConsolidationLoop(
            buffer,
            { select: (traces) => traces.slice(0, 5) },
            {
              consolidate: (batch) =>
                consolidated.push(batch.map((t) => t.content)),
            },
          ),
        )
        .build(),
    );

    loop.run(3);

    // Buffer should have 3 entries (one percept per tick)
    expect(buffer.size).toBe(3);
    // Consolidation target was called each tick with replayed traces
    expect(consolidated).toHaveLength(3);
    // First tick: 1 trace replayed. Second: 2. Third: 3.
    expect(consolidated[0]).toEqual([1]);
    expect(consolidated[1]).toEqual([1, 2]);
    expect(consolidated[2]).toEqual([1, 2, 3]);
  });
});

// ---------------------------------------------------------------------------
// Tick isolation
// ---------------------------------------------------------------------------

describe('tick isolation', () => {
  it('signals from one tick do not leak into the next', () => {
    const adapter = countingAdapter();
    const loop = createCognitiveLoop(createTopology(adapter).build());

    const trace1 = loop.tick();
    const trace2 = loop.tick();

    // Each trace has its own signals — no accumulation
    // Both ticks should have similar signal counts (same topology)
    expect(trace1.signals.length).toBe(trace2.signals.length);

    // Percepts are different — proves signals aren't reused
    const perceiveSignals1 = trace1.signals.filter(
      (s) => s.stage === 'perceive',
    );
    const perceiveSignals2 = trace2.signals.filter(
      (s) => s.stage === 'perceive',
    );
    expect(perceiveSignals1[0].content).toBe(1);
    expect(perceiveSignals2[0].content).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// onTick callback
// ---------------------------------------------------------------------------

describe('onTick callback', () => {
  it('receives trace with correct percept and action data', () => {
    const adapter = countingAdapter();
    const received: Array<{ tick: number; percept: number; action: number }> =
      [];

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withOnTick((t) =>
          received.push({
            tick: t.tickNumber,
            percept: t.percept,
            action: t.action,
          }),
        )
        .build(),
    );

    loop.run(3);

    expect(received).toHaveLength(3);
    expect(received[0]).toEqual({ tick: 0, percept: 1, action: 1 });
    expect(received[1]).toEqual({ tick: 1, percept: 2, action: 2 });
    expect(received[2]).toEqual({ tick: 2, percept: 3, action: 3 });
  });
});

// ---------------------------------------------------------------------------
// Topology builder
// ---------------------------------------------------------------------------

describe('topology builder', () => {
  it('fills all pattern slots with defaults when only adapter is provided', () => {
    const adapter = countingAdapter();
    const topology = createTopology(adapter).build();

    // Loop runs without errors — all slots have working defaults
    const loop = createCognitiveLoop(topology);
    const trace = loop.tick();

    expect(trace.percept).toBe(1);
    expect(trace.action).toBeDefined();
  });

  it('overrides specific patterns while keeping other defaults', () => {
    const adapter = fixedAdapter(5);
    const workspace = createWorkspace<number>();
    const topology = createTopology(adapter).withWorkspace(workspace).build();

    expect(topology.workspace).toBe(workspace);

    // Loop still runs — other slots are defaults
    const loop = createCognitiveLoop(topology);
    const trace = loop.tick();
    expect(trace.percept).toBe(5);
  });
});

// ---------------------------------------------------------------------------
// Multi-pattern composition
// ---------------------------------------------------------------------------

describe('multi-pattern composition', () => {
  it('prediction + competition + workspace + consolidation compose in one loop', () => {
    const adapter = countingAdapter();
    const buffer = createExperienceBuffer<number>(10);

    const loop = createCognitiveLoop(
      createTopology(adapter)
        .withPrediction(createPredictiveHierarchy([numericLayer(2.0)]))
        .withCompetition(
          createPandemonium<number, number>(
            [
              { evaluate: (n: number) => ({ output: n + 100, strength: 0.7 }) },
              { evaluate: (n: number) => ({ output: n + 200, strength: 0.4 }) },
            ],
            winnerTakeAll(),
          ),
        )
        .withWorkspace(createWorkspace())
        .withConsolidation(
          createConsolidationLoop(
            buffer,
            { select: (traces) => [...traces] },
            {
              consolidate: () => {
                /* absorb */
              },
            },
          ),
        )
        .build(),
    );

    const traces = loop.run(3);

    // All 4 patterns contributed to each tick
    traces.forEach((t) => {
      // Prediction ran
      expect(t.prediction).toBeDefined();
      // Competition ran — winner is input+100 (strength 0.7 > 0.4)
      expect(t.competitionTrace!.selected[0].output).toBe(t.percept + 100);
      // Workspace broadcast fired
      expect(t.broadcast).not.toBeNull();
      // Action came from broadcast
      expect(t.action).toBe(t.broadcast!.content);
    });

    // Buffer accumulated across all ticks
    expect(buffer.size).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// Counterfactual wiring
// ---------------------------------------------------------------------------

describe('counterfactual wiring', () => {
  /** Engine that records what each `evaluate` receives. */
  function recordingEngine(): CounterfactualEngine<number> & {
    calls: { actual: number; context: GenerationContext<number> }[];
  } {
    const calls: { actual: number; context: GenerationContext<number> }[] = [];
    return {
      calls,
      evaluate(actual, context) {
        calls.push({ actual, context });
        return [];
      },
    };
  }

  /** Two layers at states 4 and 1 on input 5: errors (1, 3). */
  const twoLayers = () => createPredictiveHierarchy([numericLayer(4), numericLayer(1)]);

  it('ranks prediction errors by the adapter magnitude', () => {
    const engine = recordingEngine();
    const adapter = { ...fixedAdapter(5), magnitude: (v: number) => 10 * Math.abs(v) };
    const trace = createCognitiveLoop(
      createTopology(adapter).withPrediction(twoLayers()).withCounterfactuals(engine).build(),
    ).tick();

    expect(trace.predictionErrors).toEqual([1, 3]);
    expect(engine.calls[0].context.recentErrors).toEqual([10, 30]);
  });

  it("evaluates the bottom layer's state after the sweep by default", () => {
    const engine = recordingEngine();
    createCognitiveLoop(
      createTopology(fixedAdapter(5)).withPrediction(twoLayers()).withCounterfactuals(engine).build(),
    ).tick();

    // 4 + 0.1 × error 1
    expect(engine.calls[0].actual).toBeCloseTo(4.1, 12);
  });

  it('evaluates the percept when the hierarchy has no layers', () => {
    const engine = recordingEngine();
    createCognitiveLoop(createTopology(fixedAdapter(5)).withCounterfactuals(engine).build()).tick();

    expect(engine.calls[0].actual).toBe(5);
  });

  it('evaluates the state a custom selector picks from the sweep and percept', () => {
    const engine = recordingEngine();
    createCognitiveLoop(
      createTopology(fixedAdapter(5))
        .withPrediction(twoLayers())
        .withCounterfactuals(engine, (cycle, percept) => cycle.states[1] + percept)
        .build(),
    ).tick();

    // layer 2: 1 + 0.1 × error 3
    expect(engine.calls[0].actual).toBeCloseTo(6.3, 12);
  });

  it("passes each tick's divergence magnitudes to the next tick", () => {
    const engine = recordingEngine();
    const divergence = (magnitude: number) => ({ magnitude }) as Divergence<number>;
    const observer = { ...noopObserver<number>(), observe: () => [divergence(0.4), divergence(0.7)] };
    createCognitiveLoop(
      createTopology(fixedAdapter(5)).withObserver(observer).withCounterfactuals(engine).build(),
    ).run(2);

    expect(engine.calls.map((c) => c.context.recentDivergences)).toEqual([[], [0.4, 0.7]]);
  });
});

// ---------------------------------------------------------------------------
// Perception ensemble
// ---------------------------------------------------------------------------

describe('perception ensemble', () => {
  /** Members read x + 2 and x + 4 at equal weight: the weighted average is x + 3. */
  const offsetRepertoire = () =>
    createRepertoire<number, number>({
      members: [2, 4].map((offset) => ({
        id: `offset-${offset}`,
        contribute: (x: number) => ({ output: x + offset, weight: 1, memberId: `offset-${offset}` }),
      })),
      aggregator: weightedAverageCrossCheck(),
    });

  it('every later stage sees the combined output; the trace keeps the raw percept', () => {
    const transduced: number[] = [];
    const transducer: AfferentTransducer<number> = {
      transduce(input) {
        transduced.push(input);
        return { drives: [], salience: 0, demonModifiers: {}, appraisalErrors: [] };
      },
      get lastDrafts() {
        return [];
      },
    };
    const adapter = fixedAdapter(5);
    const trace = createCognitiveLoop(
      createTopology(adapter)
        .withRepertoire(offsetRepertoire())
        .withTransducer(transducer)
        .withPrediction(createPredictiveHierarchy([numericLayer(4)]))
        .build(),
    ).tick();

    expect(trace.percept).toBe(5);
    expect(trace.repertoire).toMatchObject({ output: 8, contributors: 2 });
    expect(transduced).toEqual([8]);
    // Layer at state 4 against the combined input 8
    expect(trace.predictionErrors).toEqual([4]);
  });

  it('without a repertoire, later stages see the raw percept', () => {
    const adapter = fixedAdapter(5);
    const trace = createCognitiveLoop(createTopology(adapter).build()).tick();

    expect(trace.repertoire.contributors).toBe(0);
    expect(adapter.outputs).toEqual([5]);
  });
});

// ---------------------------------------------------------------------------
// Observer feed and stance scoring
// ---------------------------------------------------------------------------

describe('observer feed', () => {
  it("the next tick's observe scores what the feed returns", () => {
    const observer = createObserver<number>({ strategy: absoluteDivergence(0) });
    // Report the action; observe percept + 1, so each tick's pair diverges by 1.
    const traces = createCognitiveLoop(
      createTopology(fixedAdapter(5))
        .withObserver(observer, (trace) => ({
          reports: [{ content: trace.action, source: 'loop', timestamp: trace.tickNumber, confidence: 1 }],
          observations: [{ content: trace.percept + 1, probe: 'offset', timestamp: trace.tickNumber }],
        }))
        .build(),
    ).run(2);

    expect(traces[0].divergences).toEqual([]);
    expect(traces[1].divergences.map((d) => d.magnitude)).toEqual([1]);
  });
});

describe('intentional stance scoring', () => {
  it("scores the last prediction against the tap before each interpret; the trace keeps the interpretation", () => {
    const calls: string[] = [];
    const interpretation = noopIntentionalStance<number>().interpret();
    const stance = {
      ...noopIntentionalStance<number>(),
      interpret() {
        calls.push('interpret');
        return interpretation;
      },
      scorePrediction(actual: number) {
        calls.push(`score ${actual}`);
        return 0;
      },
    };
    let behavior = 0;
    const traces = createCognitiveLoop(
      createTopology(fixedAdapter(5))
        .withIntentionalStance(stance, { observe: () => ++behavior })
        .build(),
    ).run(2);

    expect(calls).toEqual(['score 1', 'interpret', 'score 2', 'interpret']);
    expect(traces[1].interpretation).toBe(interpretation);
  });
});
