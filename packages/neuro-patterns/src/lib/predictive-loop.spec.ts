/**
 * Contract of the PredictiveHierarchy JSDoc: sweep order, data routing,
 * trace fields, precision and settle. Behavior against the pattern's claims
 * lives in predictive-loop.thesis.spec.ts.
 */
import {
  createPredictiveHierarchy,
  type PredictiveLayer,
} from './predictive-loop.js';

interface Call {
  layer: string;
  method: 'predict' | 'computeError' | 'update';
  args: unknown[];
}

/**
 * Layer with a numeric state. `predict(s) = s + 1`, error `signal −
 * prediction`, update adds `errorBelow × precision`. Logs every call.
 */
function loggedLayer(name: string, initial: number, log: Call[]): PredictiveLayer<number> {
  let state = initial;
  return {
    predict(s) {
      log.push({ layer: name, method: 'predict', args: [s] });
      return s + 1;
    },
    computeError(prediction, signal) {
      log.push({ layer: name, method: 'computeError', args: [prediction, signal] });
      return signal - prediction;
    },
    update(errorBelow, errorAbove, precision) {
      log.push({ layer: name, method: 'update', args: [errorBelow, errorAbove, precision] });
      state += errorBelow * precision;
    },
    state: () => state,
  };
}

function twoLayers(log: Call[] = []) {
  return createPredictiveHierarchy([loggedLayer('bottom', 2, log), loggedLayer('top', 5, log)]);
}

describe('sweep', () => {
  it('predicts, then computes errors, then updates, each over every layer', () => {
    const log: Call[] = [];
    twoLayers(log).processWithTrace(10);

    const methods = log.map((c) => c.method);
    const lastPredict = methods.lastIndexOf('predict', methods.indexOf('computeError'));
    expect(methods.slice(0, lastPredict + 1).every((m) => m === 'predict')).toBe(true);
    expect(methods.filter((m) => m === 'computeError')).toHaveLength(2);
    expect(methods.indexOf('update')).toBeGreaterThan(methods.lastIndexOf('computeError'));
  });

  it('each layer predicts from its own state; the bottom compares to the input, others to the state below', () => {
    // bottom: predict(2) = 3 vs input 10 → 7; top: predict(5) = 6 vs bottom state 2 → −4.
    const trace = twoLayers().processWithTrace(10);

    expect(trace.signals).toEqual([10, 2]);
    expect(trace.predictions).toEqual([3, 6]);
    expect(trace.errors).toEqual([7, -4]);
  });

  it('passes each layer the error on its prediction, the error above, and the precision', () => {
    const log: Call[] = [];
    const h = twoLayers(log);
    h.setPrecision(0.5);
    h.processWithTrace(10);

    const updates = log.filter((c) => c.method === 'update');
    expect(updates).toEqual([
      { layer: 'bottom', method: 'update', args: [7, -4, 0.5] },
      { layer: 'top', method: 'update', args: [-4, undefined, 0.5] },
    ]);
  });

  it('traces states after updates and outputs the bottom prediction from its updated state', () => {
    // bottom: 2 + 7 = 9; top: 5 − 4 = 1. Output: predict(9) = 10.
    const trace = twoLayers().processWithTrace(10);

    expect(trace.states).toEqual([9, 1]);
    expect(trace.output).toBe(10);
  });

  it('process returns the output of the same sweep', () => {
    expect(twoLayers().process(10)).toBe(twoLayers().processWithTrace(10).output);
  });
});

describe('precision', () => {
  it('starts at 1', () => {
    expect(twoLayers().precision()).toBe(1);
  });

  it('a detached setter applies from the next sweep', () => {
    const log: Call[] = [];
    const h = twoLayers(log);
    const { setPrecision } = h;
    setPrecision(3);
    h.process(10);

    expect(h.precision()).toBe(3);
    expect(log.filter((c) => c.method === 'update').map((c) => c.args[2])).toEqual([3, 3]);
  });
});

describe('settle', () => {
  it('runs maxIterations sweeps without a convergence predicate', () => {
    const run = twoLayers().settle(10, { maxIterations: 4 });

    expect(run.iterationCount).toBe(4);
    expect(run.iterations).toHaveLength(4);
    expect(run.converged).toBe(false);
  });

  it('stops after the first sweep the predicate accepts and passes it errors and index', () => {
    const seen: [number[], number][] = [];
    const run = twoLayers().settle(10, {
      maxIterations: 10,
      hasConverged: (errors, i) => {
        seen.push([errors, i]);
        return i === 2;
      },
    });

    expect(run.converged).toBe(true);
    expect(run.iterationCount).toBe(3);
    expect(seen.map(([, i]) => i)).toEqual([0, 1, 2]);
    expect(seen.map(([e]) => e)).toEqual(run.iterations.map((t) => t.errors));
  });

  it('equals the same number of process calls, and outputs the last sweep', () => {
    const settled = twoLayers();
    const run = settled.settle(10, { maxIterations: 3 });
    const manual = twoLayers();
    for (let i = 0; i < 3; i++) manual.process(10);

    expect(settled.layers.map((l) => l.state())).toEqual(manual.layers.map((l) => l.state()));
    expect(run.output).toBe(run.iterations[2].output);
  });
});
