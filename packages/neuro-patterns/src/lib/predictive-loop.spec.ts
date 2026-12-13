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
    update(error: number, precision = 1): void {
      currentBias += error * 0.1 * precision;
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

  it('a multi-layer hierarchy learns to predict its input', () => {
    const hierarchy = createPredictiveHierarchy([
      createNumericLayer(2),
      createNumericLayer(-1),
      createNumericLayer(3),
    ]);

    const target = 10;
    const first = hierarchy.process(target);
    for (let i = 0; i < 400; i++) {
      hierarchy.process(target);
    }

    expect(first).toBeCloseTo(9.1, 10);
    expect(hierarchy.process(target)).toBeCloseTo(target, 2);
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

describe('top-down predictions, bottom-up errors', () => {
  it('layer i predicts from the prediction of layer i + 1', () => {
    // Top (bias -3) predicts from the input: 10 - 3 = 7.
    // Bottom (bias 5) predicts from the top's prediction: 7 + 5 = 12.
    const h = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);
    const trace = h.processWithTrace(10);

    expect(trace.predictions).toEqual([12, 7]);
  });

  it('changing the top layer changes the bottom layer prediction and error', () => {
    const weakTop = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(1),
    ]).processWithTrace(10);
    const strongTop = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(100),
    ]).processWithTrace(10);

    expect(weakTop.predictions[0]).toBe(16);
    expect(weakTop.errors[0]).toBe(-6);
    expect(strongTop.predictions[0]).toBe(115);
    expect(strongTop.errors[0]).toBe(-105);
  });

  it('each layer above the bottom receives the error of the layer below as its actual', () => {
    // Predictions top-down from input 0: 3, 3 + 2 = 5, 5 + 1 = 6.
    // Errors bottom-up: 0 - 6 = -6, -6 - 5 = -11, -11 - 3 = -14.
    const h = createPredictiveHierarchy([
      createNumericLayer(1),
      createNumericLayer(2),
      createNumericLayer(3),
    ]);
    const trace = h.processWithTrace(0);

    expect(trace.predictions).toEqual([6, 5, 3]);
    expect(trace.actuals).toEqual([0, -6, -11]);
    expect(trace.errors).toEqual([-6, -11, -14]);
  });

  it('predicts top-down, then computes errors and updates bottom-up, then predicts top-down for the output', () => {
    const calls: string[] = [];
    const logged = (name: string): PredictiveLayer<number> => ({
      predict(context) {
        calls.push(`predict:${name}`);
        return context;
      },
      computeError(prediction, actual) {
        calls.push(`error:${name}`);
        return actual - prediction;
      },
      update() {
        calls.push(`update:${name}`);
      },
    });
    const h = createPredictiveHierarchy([logged('bottom'), logged('top')]);

    h.process(0);

    expect(calls).toEqual([
      'predict:top',
      'predict:bottom',
      'error:bottom',
      'update:bottom',
      'error:top',
      'update:top',
      'predict:top',
      'predict:bottom',
    ]);
  });

  it('output is the bottom layer prediction after all layers updated', () => {
    // Sweep on input 10: errors are -2 (bottom) and -9 (top), so the
    // biases become 5 - 0.2 = 4.8 and -3 - 0.9 = -3.9.
    // Output: (10 - 3.9) + 4.8 = 10.9.
    const h = createPredictiveHierarchy([
      createNumericLayer(5),
      createNumericLayer(-3),
    ]);
    const trace = h.processWithTrace(10);

    expect(trace.errors).toEqual([-2, -9]);
    expect(trace.output).toBeCloseTo(10.9, 10);
  });
});

describe('precision', () => {
  it('starts at 1 and is passed to every layer update', () => {
    const received: (number | undefined)[] = [];
    const recording = (): PredictiveLayer<number> => ({
      predict: (context) => context,
      computeError: (prediction, actual) => actual - prediction,
      update(_error, precision) {
        received.push(precision);
      },
    });
    const h = createPredictiveHierarchy([recording(), recording()]);

    h.process(0);

    expect(h.precision()).toBe(1);
    expect(received).toEqual([1, 1]);
  });

  it('higher precision gives a larger update per sweep', () => {
    const baseline = createStatefulLayer(10);
    const precise = createStatefulLayer(10);
    const a = createPredictiveHierarchy([baseline]);
    const b = createPredictiveHierarchy([precise]);
    b.setPrecision(3);

    // Same error (-10) in both; the update is 0.1 * error * precision.
    const traceA = a.processWithTrace(0);
    const traceB = b.processWithTrace(0);

    expect(traceA.errors).toEqual(traceB.errors);
    expect(baseline.state?.()).toBeCloseTo(9, 10);
    expect(precise.state?.()).toBeCloseTo(7, 10);
  });

  it('setPrecision works as a detached gain setter', () => {
    const layer = createStatefulLayer(10);
    const h = createPredictiveHierarchy([layer]);
    const setGain: (g: number) => void = h.setPrecision;

    setGain(0.5);
    h.process(0);

    expect(h.precision()).toBe(0.5);
    expect(layer.state?.()).toBeCloseTo(9.5, 10);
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
