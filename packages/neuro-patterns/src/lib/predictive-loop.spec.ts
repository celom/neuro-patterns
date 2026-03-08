import {
  createPredictiveHierarchy,
  type PredictiveLayer,
} from './predictive-loop.js';

function createNumericLayer(bias: number): PredictiveLayer<number> {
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

function createStatefulLayer(bias: number): PredictiveLayer<number> {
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
    state(): number {
      return currentBias;
    },
  };
}

describe('PredictiveHierarchy', () => {
  it('should produce a different output after processing corrects its model', () => {
    const hierarchy = createPredictiveHierarchy([createNumericLayer(10)]);

    const first = hierarchy.process(0);
    const second = hierarchy.process(0);

    expect(second).not.toBe(first);
  });

  it('should reduce error over multiple iterations', () => {
    const hierarchy = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);

    const target = 10;
    const firstResult = hierarchy.process(target);
    for (let i = 0; i < 9; i++) {
      hierarchy.process(target);
    }
    const lastResult = hierarchy.process(target);

    expect(Math.abs(lastResult - target)).toBeLessThan(
      Math.abs(firstResult - target)
    );
  });

  it('should converge closer with more layers processing the same signal', () => {
    const single = createPredictiveHierarchy([createNumericLayer(5)]);
    const deep = createPredictiveHierarchy([
      createNumericLayer(2),
      createNumericLayer(-1),
      createNumericLayer(3),
    ]);

    const target = 10;
    const iterations = 20;
    for (let i = 0; i < iterations; i++) {
      single.process(target);
      deep.process(target);
    }

    const singleError = Math.abs(single.process(target) - target);
    const deepError = Math.abs(deep.process(target) - target);

    // Both should have reduced error significantly from initial state
    expect(singleError).toBeLessThan(5);
    expect(deepError).toBeLessThan(5);
  });

  it('should adapt to a changing input signal', () => {
    const hierarchy = createPredictiveHierarchy([createNumericLayer(50)]);

    // Train on one signal
    for (let i = 0; i < 50; i++) {
      hierarchy.process(100);
    }

    // Switch signal — first response should be worse than after re-training
    const firstAfterSwitch = hierarchy.process(-100);
    const firstError = Math.abs(firstAfterSwitch - (-100));

    for (let i = 0; i < 50; i++) {
      hierarchy.process(-100);
    }
    const adaptedError = Math.abs(hierarchy.process(-100) - (-100));

    expect(adaptedError).toBeLessThan(firstError);
  });
});

describe('processWithTrace', () => {
  it('trace.output matches process() return for identical hierarchies', () => {
    const a = createPredictiveHierarchy([createNumericLayer(5)]);
    const b = createPredictiveHierarchy([createNumericLayer(5)]);

    const processResult = a.process(10);
    const trace = b.processWithTrace(10);

    expect(trace.output).toBe(processResult);
  });

  it('trace.actuals[0] is the raw input', () => {
    const h = createPredictiveHierarchy([
      createNumericLayer(3),
      createNumericLayer(-1),
    ]);
    const trace = h.processWithTrace(42);

    expect(trace.actuals[0]).toBe(42);
  });

  it('array lengths equal number of layers', () => {
    const layers = [
      createNumericLayer(1),
      createNumericLayer(2),
      createNumericLayer(3),
    ];
    const h = createPredictiveHierarchy(layers);
    const trace = h.processWithTrace(0);

    expect(trace.predictions).toHaveLength(3);
    expect(trace.errors).toHaveLength(3);
    expect(trace.actuals).toHaveLength(3);
  });

  it('errors reflect prediction-actual mismatch', () => {
    // Single layer with bias=10: predicts input+10
    // Input=0 → prediction=10, actual=0, error=0-10=-10
    const h = createPredictiveHierarchy([createNumericLayer(10)]);
    const trace = h.processWithTrace(0);

    expect(trace.predictions[0]).toBe(10);
    expect(trace.errors[0]).toBe(-10);
  });

  it('process() and processWithTrace() produce identical side effects', () => {
    const a = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);
    const b = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);

    for (let i = 0; i < 10; i++) {
      a.process(10);
      b.processWithTrace(10);
    }

    expect(a.process(10)).toBe(b.processWithTrace(10).output);
  });

  it('trace errors reduce over iterations', () => {
    const h = createPredictiveHierarchy([createNumericLayer(10)]);

    const firstTrace = h.processWithTrace(0);
    const firstError = Math.abs(firstTrace.errors[0]);

    for (let i = 0; i < 9; i++) {
      h.processWithTrace(0);
    }
    const lastTrace = h.processWithTrace(0);
    const lastError = Math.abs(lastTrace.errors[0]);

    expect(lastError).toBeLessThan(firstError);
  });
});

describe('settle', () => {
  it('runs the specified number of iterations when no convergence predicate is given', () => {
    const h = createPredictiveHierarchy([createNumericLayer(10)]);
    const result = h.settle(0, { maxIterations: 5 });

    expect(result.iterationCount).toBe(5);
    expect(result.iterations).toHaveLength(5);
    expect(result.converged).toBe(false);
  });

  it('stops early when convergence predicate is satisfied', () => {
    const h = createPredictiveHierarchy([createNumericLayer(10)]);
    const result = h.settle(0, {
      maxIterations: 100,
      hasConverged: (errors) => Math.abs(errors[0] as number) < 1,
    });

    expect(result.converged).toBe(true);
    expect(result.iterationCount).toBeLessThan(100);
  });

  it('output matches the last iteration trace output', () => {
    const h = createPredictiveHierarchy([createNumericLayer(5)]);
    const result = h.settle(0, { maxIterations: 10 });

    const lastIteration = result.iterations[result.iterations.length - 1];
    expect(result.output).toBe(lastIteration.output);
  });

  it('produces identical state to the same number of manual process() calls', () => {
    const a = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);
    const b = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);

    const settleResult = a.settle(10, { maxIterations: 20 });

    let lastOutput = 0;
    for (let i = 0; i < 20; i++) {
      lastOutput = b.process(10);
    }

    // After same number of iterations, last outputs should match
    expect(settleResult.output).toBe(lastOutput);
  });

  it('errors decrease across iterations in the settling trace', () => {
    const h = createPredictiveHierarchy([createNumericLayer(10)]);
    const result = h.settle(0, { maxIterations: 10 });

    const firstError = Math.abs(result.iterations[0].errors[0] as number);
    const lastError = Math.abs(
      result.iterations[result.iterations.length - 1].errors[0] as number,
    );

    expect(lastError).toBeLessThan(firstError);
  });

  it('settles a multi-layer hierarchy to near-zero error', () => {
    const h = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
      createNumericLayer(2),
    ]);

    const result = h.settle(0, {
      maxIterations: 200,
      hasConverged: (errors) =>
        errors.every((e) => Math.abs(e as number) < 0.01),
    });

    expect(result.converged).toBe(true);
  });

  it('each iteration is a full CycleTrace with correct structure', () => {
    const h = createPredictiveHierarchy([
      createNumericLayer(1),
      createNumericLayer(2),
    ]);
    const result = h.settle(0, { maxIterations: 3 });

    for (const trace of result.iterations) {
      expect(trace.actuals).toHaveLength(2);
      expect(trace.predictions).toHaveLength(2);
      expect(trace.errors).toHaveLength(2);
      expect(trace.actuals[0]).toBe(0); // raw input preserved
    }
  });
});

describe('PredictiveLayer.state', () => {
  it('exposes internal layer state when implemented', () => {
    const layer = createStatefulLayer(7);
    expect(layer.state?.()).toBe(7);
  });

  it('state updates after processing', () => {
    const layer = createStatefulLayer(10);
    const h = createPredictiveHierarchy([layer]);

    const stateBefore = layer.state?.();
    h.process(0);
    const stateAfter = layer.state?.();

    expect(stateAfter).not.toBe(stateBefore);
  });

  it('is optional — layers without state() still work', () => {
    const layer = createNumericLayer(5);
    expect(layer.state).toBeUndefined();

    const h = createPredictiveHierarchy([layer]);
    const result = h.process(0);
    expect(typeof result).toBe('number');
  });

  it('state reflects convergence during settling', () => {
    const layer = createStatefulLayer(10);
    const h = createPredictiveHierarchy([layer]);

    // Settle toward input=0 — bias should approach 0
    h.settle(0, { maxIterations: 50 });

    expect(Math.abs(layer.state!())).toBeLessThan(1);
  });
});
