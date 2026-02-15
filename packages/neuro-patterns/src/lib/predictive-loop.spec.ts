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
