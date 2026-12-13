import type { PredictiveLayer } from './predictive-loop.js';
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  errorDrivenGenerator,
  divergenceDrivenGenerator,
  narrativeBranchGenerator,
  stochasticGenerator,
  absoluteContrast,
  outcomesAsTraces,
  type Intervention,
  type Scenario,
  type GenerationContext,
  type CounterfactualOutcome,
} from './counterfactual-engine.js';
import type { Episode } from './narrative-self.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

function emptyContext(): GenerationContext<number> {
  return {
    recentErrors: [],
    recentDivergences: [],
    narrativeEpisodes: [],
    explorationBreadth: 0.5,
  };
}

function contextWithErrors(errors: number[]): GenerationContext<number> {
  return { ...emptyContext(), recentErrors: errors };
}

function contextWithEpisodes(episodes: Episode<number>[]): GenerationContext<number> {
  return { ...emptyContext(), narrativeEpisodes: episodes };
}

function makeEpisode(id: string, content: number, startTime: number, endTime: number): Episode<number> {
  return { id, content, startTime, endTime, salience: 1, sources: [startTime], tags: [] };
}

/** Predictive layer with learnable bias — same as composition.spec.ts helper. */
function createNumericPredictor(bias: number): PredictiveLayer<number> {
  let currentBias = bias;
  return {
    predict(context: number): number {
      return context + currentBias;
    },
    computeError(prediction: number, actual: number): number {
      return actual - prediction;
    },
    update(error: number): void {
      currentBias += error * 0.1;
    },
  };
}

describe('Counterfactual Engine', () => {
  // 1. Intervention applies transformation correctly
  it('intervention applies transformation correctly', () => {
    const intervention: Intervention<number> = {
      variable: 'value',
      apply: (state) => state + 5,
    };
    expect(intervention.apply(10)).toBe(15);
  });

  // 2. Intervention preserves actual state
  it('intervention preserves actual state (immutability)', () => {
    const actual = { x: 10, y: 20 };
    const intervention: Intervention<{ x: number; y: number }> = {
      variable: 'x',
      apply: (state) => ({ ...state, x: state.x + 100 }),
    };
    intervention.apply(actual);
    expect(actual.x).toBe(10);
  });

  // 3. Scenario captures actual + hypothetical pairing
  it('scenario captures actual + hypothetical pairing', () => {
    const intervention: Intervention<number> = {
      variable: 'v',
      apply: (s) => s * 2,
    };
    const scenario: Scenario<number> = {
      actual: 10,
      interventions: [intervention],
      hypothetical: intervention.apply(10),
      source: 'test',
    };
    expect(scenario.actual).toBe(10);
    expect(scenario.hypothetical).toBe(20);
    expect(scenario.source).toBe('test');
  });

  // 4-5. predictiveLayerAsSimulator bridge
  it('predictiveLayerAsSimulator calls predict without update', () => {
    const layer = createNumericPredictor(5);
    const sim = predictiveLayerAsSimulator(layer);

    // Simulate — should use predict only
    const result = sim.simulate(10);
    expect(result).toBe(15); // 10 + 5

    // Simulate again — bias should NOT have changed
    const result2 = sim.simulate(10);
    expect(result2).toBe(15);
  });

  it('predictiveLayerAsSimulator has no side effects on source layer', () => {
    const layer = createNumericPredictor(5);
    const sim = predictiveLayerAsSimulator(layer);

    // Use the simulator
    sim.simulate(100);
    sim.simulate(200);

    // The original layer should still have its original bias
    expect(layer.predict(0)).toBe(5);
  });

  // 6-7. Error-driven generator
  it('error-driven generator produces scenarios from highest errors', () => {
    const gen = errorDrivenGenerator<number>(
      (actual, errorIdx) => ({
        variable: `error-${errorIdx}`,
        apply: (s) => s + (errorIdx + 1) * 10,
      })
    );

    const ctx = contextWithErrors([0.1, 0.9, 0.5]);
    const scenarios = gen.generate(42, ctx);

    expect(scenarios.length).toBeGreaterThan(0);
    expect(scenarios[0].source).toBe('error-driven');
    // Should prioritize highest error (index 1, value 0.9)
    expect(scenarios[0].interventions[0].variable).toBe('error-1');
  });

  it('error-driven generator respects topK limit', () => {
    const gen = errorDrivenGenerator<number>(
      (actual, errorIdx) => ({
        variable: `error-${errorIdx}`,
        apply: (s) => s + errorIdx,
      }),
      2
    );

    const ctx = contextWithErrors([0.1, 0.9, 0.5, 0.7, 0.3]);
    const scenarios = gen.generate(42, ctx);
    expect(scenarios.length).toBe(2);
  });

  // 8. Narrative-branch generator
  it('narrative-branch generator branches at episode boundaries', () => {
    const gen = narrativeBranchGenerator<number>(
      (actual, episode) => ({
        variable: `branch-${episode.id}`,
        apply: (s) => s + episode.content,
      })
    );

    const episodes = [
      makeEpisode('ep1', 10, 0, 5),
      makeEpisode('ep2', 20, 6, 10),
    ];
    const ctx = contextWithEpisodes(episodes);
    const scenarios = gen.generate(42, ctx);

    expect(scenarios.length).toBe(2);
    expect(scenarios[0].source).toBe('narrative-branch');
    expect(scenarios[0].interventions[0].variable).toBe('branch-ep1');
  });

  // 9-10. Stochastic generator
  it('stochastic generator produces requested count of scenarios', () => {
    const gen = stochasticGenerator<number>(
      (actual, breadth) => ({
        variable: 'random',
        apply: (s) => s + breadth * 10,
      }),
      5
    );
    const scenarios = gen.generate(42, emptyContext());
    expect(scenarios.length).toBe(5);
    expect(scenarios[0].source).toBe('stochastic');
  });

  it('stochastic generator respects exploration breadth', () => {
    let capturedBreadth = 0;
    const gen = stochasticGenerator<number>(
      (actual, breadth) => {
        capturedBreadth = breadth;
        return { variable: 'r', apply: (s) => s + breadth };
      },
      1
    );

    const ctx = { ...emptyContext(), explorationBreadth: 0.8 };
    gen.generate(42, ctx);
    expect(capturedBreadth).toBe(0.8);
  });

  // 11. absoluteContrast evaluator
  it('absoluteContrast returns absolute difference', () => {
    const evaluator = absoluteContrast();
    expect(evaluator.contrast(15, 10)).toBe(5);
    expect(evaluator.contrast(10, 15)).toBe(5);
    expect(evaluator.contrast(10, 10)).toBe(0);
  });

  // 12. Full pipeline: generate -> simulate -> evaluate
  it('createCounterfactualEngine: full pipeline', () => {
    const layer = createNumericPredictor(5);
    const sim = predictiveLayerAsSimulator(layer);

    const gen = stochasticGenerator<number>(
      (actual, breadth) => ({
        variable: 'perturb',
        apply: (s) => s + 10,
      }),
      3
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    const outcomes = engine.evaluate(100, emptyContext());

    expect(outcomes.length).toBe(3);
    for (const o of outcomes) {
      expect(o.scenario).toBeDefined();
      expect(o.simulatedOutcome).toBeDefined();
      expect(o.contrastiveValue).toBeGreaterThanOrEqual(0);
    }
  });

  // 13. Engine respects maxScenarios budget
  it('engine respects maxScenarios budget', () => {
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
    const gen = stochasticGenerator<number>(
      (actual) => ({ variable: 'r', apply: (s) => s + 1 }),
      20
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 5,
    });

    const outcomes = engine.evaluate(100, emptyContext());
    expect(outcomes.length).toBe(5);
  });

  // 14. Outcomes sorted by contrastive value descending
  it('outcomes sorted by contrastive value descending', () => {
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));

    // Generator that produces scenarios with known different contrasts
    let callIdx = 0;
    const gen = stochasticGenerator<number>(
      (actual) => {
        const offset = [1, 100, 50][callIdx % 3];
        callIdx++;
        return { variable: 'r', apply: (s) => s + offset };
      },
      3
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    const outcomes = engine.evaluate(0, emptyContext());

    for (let i = 0; i < outcomes.length - 1; i++) {
      expect(outcomes[i].contrastiveValue).toBeGreaterThanOrEqual(
        outcomes[i + 1].contrastiveValue
      );
    }
  });

  // 15. Empty context with no generators
  it('empty generators produce empty outcomes', () => {
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });
    expect(engine.evaluate(100, emptyContext())).toEqual([]);
  });

  // 16. Multiple generators merge
  it('multiple generators merge their scenarios', () => {
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
    const gen1 = stochasticGenerator<number>(
      (actual) => ({ variable: 'a', apply: (s) => s + 1 }),
      2
    );
    const gen2 = stochasticGenerator<number>(
      (actual) => ({ variable: 'b', apply: (s) => s + 2 }),
      3
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen1, gen2],
      evaluator: absoluteContrast(),
      maxScenarios: 100,
    });

    const outcomes = engine.evaluate(0, emptyContext());
    expect(outcomes.length).toBe(5);
  });

  // 17. outcomesAsTraces bridge
  it('outcomesAsTraces: high-contrastive -> high-priority traces', () => {
    const outcomes: CounterfactualOutcome<number>[] = [
      {
        scenario: { actual: 0, interventions: [], hypothetical: 10, source: 'test' },
        simulatedOutcome: 10,
        actualOutcome: 0,
        contrastiveValue: 100,
      },
      {
        scenario: { actual: 0, interventions: [], hypothetical: 5, source: 'test' },
        simulatedOutcome: 5,
        actualOutcome: 0,
        contrastiveValue: 20,
      },
    ];

    const traces = outcomesAsTraces(outcomes, 0.1);

    expect(traces.length).toBe(2);
    expect(traces[0].marker.arousal).toBeGreaterThan(traces[1].marker.arousal);
    expect(traces[0].marker.arousal).toBeCloseTo(100 * 0.1, 5);
  });

  it('outcomesAsTraces stamps traces from the injected clock', () => {
    const outcome = (simulatedOutcome: number): CounterfactualOutcome<number> => ({
      scenario: { actual: 0, interventions: [], hypothetical: simulatedOutcome, source: 'test' },
      simulatedOutcome,
      actualOutcome: 0,
      contrastiveValue: 1,
    });
    let calls = 0;
    const clock = () => {
      calls++;
      return 1000;
    };

    const traces = outcomesAsTraces([outcome(10), outcome(5), outcome(7)], 1, clock);

    expect(traces.map((t) => t.timestamp)).toEqual([1000, 1001, 1002]);
    expect(calls).toBe(1);
  });

  it('engine and trace bridge repeat their output for the same inputs', () => {
    const run = () => {
      const engine = createCounterfactualEngine({
        simulator: predictiveLayerAsSimulator(createNumericPredictor(3)),
        generators: [
          errorDrivenGenerator<number>((actual, idx) => ({
            variable: `error-${idx}`,
            apply: (s) => s + (idx + 1) * 10,
          })),
        ],
        evaluator: absoluteContrast(),
        maxScenarios: 2,
      });
      const outcomes = engine.evaluate(1, contextWithErrors([0.1, 0.9, 0.5]));
      return outcomesAsTraces(outcomes, 0.01, () => 500);
    };

    const first = run();
    expect(first).toEqual([
      { content: 34, timestamp: 500, marker: { valence: 0, arousal: 0.3, goalRelevance: 0.3 } },
      { content: 24, timestamp: 501, marker: { valence: 0, arousal: 0.2, goalRelevance: 0.2 } },
    ]);
    expect(run()).toEqual(first);
  });

  // 18. Composition: Memory Consolidation traces as simulation substrate
  it('composition: consolidated knowledge informs simulation', () => {
    // Train a predictor (simulating consolidated knowledge)
    const layer = createNumericPredictor(0);
    for (let i = 0; i < 50; i++) {
      const pred = layer.predict(10);
      const err = layer.computeError(pred, 10);
      layer.update(err);
    }

    // Now use that trained layer as simulator
    const sim = predictiveLayerAsSimulator(layer);
    const result = sim.simulate(10);
    // Should predict close to 10 (well-trained)
    expect(Math.abs(result - 10)).toBeLessThan(1);
  });

  // 19. Composition: Narrative Self episodes as branch points
  it('composition: narrative episodes drive counterfactual branching', () => {
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
    const gen = narrativeBranchGenerator<number>(
      (actual, ep) => ({
        variable: `alt-${ep.id}`,
        apply: (s) => s + ep.content,
      })
    );

    const episodes = [
      makeEpisode('turning-point', 50, 0, 5),
      makeEpisode('crisis', 100, 6, 10),
    ];

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    const outcomes = engine.evaluate(0, contextWithEpisodes(episodes));
    expect(outcomes.length).toBe(2);
  });

  // 20. Composition: Observer divergences drive generation
  it('divergence-driven generator produces scenarios from the highest-magnitude divergences', () => {
    const gen = divergenceDrivenGenerator<number>(
      (actual, idx) => ({
        variable: `divergence-${idx}`,
        apply: (s) => s + idx * 10,
      }),
      2
    );

    const scenarios = gen.generate(42, {
      ...emptyContext(),
      recentErrors: [0.9],
      recentDivergences: [0.2, 0.8, -0.5, 0.1],
    });

    expect(scenarios.map((s) => s.interventions[0].variable)).toEqual([
      'divergence-1',
      'divergence-2',
    ]);
    expect(scenarios.map((s) => s.hypothetical)).toEqual([52, 62]);
    expect(scenarios.map((s) => s.source)).toEqual([
      'divergence-driven',
      'divergence-driven',
    ]);
  });

  it('error-driven generator ignores recentDivergences', () => {
    const gen = errorDrivenGenerator<number>((actual, idx) => ({
      variable: `error-${idx}`,
      apply: (s) => s + idx,
    }));

    const scenarios = gen.generate(42, {
      ...emptyContext(),
      recentDivergences: [0.2, 0.8],
    });

    expect(scenarios).toEqual([]);
  });

  it('composition: observer divergences reach the engine through recentDivergences', () => {
    const engine = createCounterfactualEngine({
      simulator: predictiveLayerAsSimulator(createNumericPredictor(0)),
      generators: [
        divergenceDrivenGenerator<number>((actual, idx) => ({
          variable: `divergence-${idx}`,
          apply: (s) => s + (idx + 1) * 10,
        })),
      ],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    const outcomes = engine.evaluate(0, {
      ...emptyContext(),
      recentDivergences: [0.2, 0.8, 0.1],
    });

    expect(outcomes.map((o) => o.scenario.interventions[0].variable)).toEqual([
      'divergence-2',
      'divergence-1',
      'divergence-0',
    ]);
    expect(outcomes.map((o) => o.contrastiveValue)).toEqual([30, 20, 10]);
  });

  // 21. Composition: DA modulates exploration breadth
  it('composition: DA modulates exploration breadth', () => {
    const breadths: number[] = [];
    const gen = stochasticGenerator<number>(
      (actual, breadth) => {
        breadths.push(breadth);
        return { variable: 'r', apply: (s) => s + breadth };
      },
      1
    );
    const sim = predictiveLayerAsSimulator(createNumericPredictor(0));
    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    // Low DA -> narrow
    engine.evaluate(0, { ...emptyContext(), explorationBreadth: 0.1 });
    // High DA -> broad
    engine.evaluate(0, { ...emptyContext(), explorationBreadth: 0.9 });

    expect(breadths[0]).toBe(0.1);
    expect(breadths[1]).toBe(0.9);
  });

  // 22. Anti-Cartesian: simulator has no side effects
  it('anti-Cartesian: simulator has no side effects on source layer', () => {
    const layer = createNumericPredictor(5);
    const sim = predictiveLayerAsSimulator(layer);
    const gen = stochasticGenerator<number>(
      (actual) => ({ variable: 'r', apply: (s) => s + 100 }),
      10
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators: [gen],
      evaluator: absoluteContrast(),
      maxScenarios: 10,
    });

    // Run many evaluations
    for (let i = 0; i < 20; i++) {
      engine.evaluate(i * 10, emptyContext());
    }

    // Layer bias should be unchanged
    expect(layer.predict(0)).toBe(5);
  });

  // 23. maxScenarios bounds returned outcomes; generators bound simulation
  it('maxScenarios truncates after every scenario is simulated and ranked', () => {
    let simulations = 0;
    const sim = {
      simulate(hypothetical: number): number {
        simulations++;
        return hypothetical;
      },
    };
    // 5 generators each producing 10 scenarios = 50 total, offsets 1..50
    let offset = 0;
    const generators = Array.from({ length: 5 }, () =>
      stochasticGenerator<number>(() => {
        const step = ++offset;
        return { variable: `r-${step}`, apply: (s) => s + step };
      }, 10)
    );

    const engine = createCounterfactualEngine({
      simulator: sim,
      generators,
      evaluator: absoluteContrast(),
      maxScenarios: 7,
    });

    const outcomes = engine.evaluate(0, emptyContext());

    // 50 scenarios + the actual state
    expect(simulations).toBe(51);
    // The 7 returned are the highest-contrast of all 50, generated last
    expect(outcomes.map((o) => o.contrastiveValue)).toEqual([
      50, 49, 48, 47, 46, 45, 44,
    ]);
  });
});
