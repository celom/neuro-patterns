import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
  trendBelief,
  directionalDesire,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
  type BehaviorTap,
  type Belief,
  type Desire,
  type StancePredictor,
} from './intentional-stance.js';
import { predictiveLayerAsSimulator } from './counterfactual-engine.js';
import type { PredictiveLayer } from './predictive-loop.js';

function numericAccuracy(pred: number, actual: number): number {
  return 1 / (1 + Math.abs(pred - actual));
}

function exactAccuracy(pred: number, actual: number): number {
  return pred === actual ? 1 : 0;
}

function defaultConfig(tapValue = 0) {
  return {
    tap: { observe: () => tapValue } as BehaviorTap<number>,
    beliefStrategy: latestOutputBelief<number>(),
    desireStrategy: errorMinimizationDesire<number>((obs) => Math.abs(obs)),
    rationalizer: linearRationalizer<number>(
      (b, d, s) => b + (d - b) * s,
      0.5
    ),
    accuracy: numericAccuracy,
    demotionThreshold: 0.3,
    windowSize: 5,
  };
}

/** Lower-stance predictor returning `fn(observation)`. */
function predictorOf(
  fn: (observation: number) => number,
  confidence = 1
): StancePredictor<number> {
  return { predict: (observation) => ({ prediction: fn(observation), confidence }) };
}

/** Run `cycles` interpret/score cycles; the system always emits `actual`. */
function runCycles(
  adapter: { interpret(): unknown; scorePrediction(actual: number): number },
  cycles: number,
  actual = 0
): void {
  for (let i = 0; i < cycles; i++) {
    adapter.interpret();
    adapter.scorePrediction(actual);
  }
}

/** State held at 0; predicts `state + bias`; `update` adds 0.1 × error to the bias. */
function createNumericPredictor(bias: number): PredictiveLayer<number> {
  let currentBias = bias;
  return {
    predict(state: number): number {
      return state + currentBias;
    },
    computeError(prediction: number, signal: number): number {
      return signal - prediction;
    },
    update(error: number): void {
      currentBias += error * 0.1;
    },
    state: () => 0,
  };
}

describe('Intentional Stance Adapter', () => {
  describe('belief inference', () => {
    it('latestOutputBelief captures most recent observation', () => {
      const strategy = latestOutputBelief<number>();
      const belief = strategy.infer(42);
      expect(belief.content).toBe(42);
      expect(belief.confidence).toBe(1);
    });

    it('trendBelief computes windowed average', () => {
      const avg = (values: number[]) =>
        values.reduce((a, b) => a + b, 0) / values.length;
      const strategy = trendBelief<number>(3, avg);

      expect(strategy.infer(2).content).toBe(2);
      expect(strategy.infer(4).content).toBe(3); // avg(2,4)
      expect(strategy.infer(6).content).toBe(4); // avg(2,4,6)
      expect(strategy.infer(8).content).toBe(6); // avg(4,6,8): window slides
    });

    it('trendBelief confidence increases with observations up to window', () => {
      const avg = (values: number[]) =>
        values.reduce((a, b) => a + b, 0) / values.length;
      const strategy = trendBelief<number>(5, avg);

      const b1 = strategy.infer(10);
      const b2 = strategy.infer(20);
      const b3 = strategy.infer(30);

      expect(b1.confidence).toBeLessThan(b3.confidence);
      expect(b2.confidence).toBeLessThan(b3.confidence);
    });

    it('belief strategies read inferredAt from the injected clock', () => {
      const avg = (values: number[]) => values[0];

      expect(latestOutputBelief<number>(() => 7).infer(10).inferredAt).toBe(7);
      expect(trendBelief<number>(3, avg, () => 8).infer(10).inferredAt).toBe(8);
    });

    it('beliefs carry inferredAt timestamp', () => {
      const before = Date.now();
      const strategy = latestOutputBelief<number>();
      const belief = strategy.infer(10);
      const after = Date.now();

      expect(belief.inferredAt).toBeGreaterThanOrEqual(before);
      expect(belief.inferredAt).toBeLessThanOrEqual(after);
    });
  });

  describe('desire inference', () => {
    it('directionalDesire infers trend from consecutive observations', () => {
      const direction = (curr: number, prev: number) => curr - prev;
      const strategy = directionalDesire(direction);

      const first = strategy.infer(10); // first observation: no direction
      const desire = strategy.infer(15); // direction = +5

      expect(first.content).toBe(10);
      expect(first.strength).toBe(0);
      expect(desire.content).toBe(20); // 15 + 5
      expect(desire.strength).toBe(1);
    });

    it('directionalDesire accepts only numeric observations', () => {
      type Point = { v: number };
      const direction = (curr: Point, prev: Point) => curr.v - prev.v;

      // @ts-expect-error observations are numbers
      const strategy = directionalDesire(direction);

      expect(typeof strategy.infer(1).content).toBe('number');
    });

    it('directionalDesire below threshold yields zero strength', () => {
      const direction = (curr: number, prev: number) => curr - prev;
      const strategy = directionalDesire(direction, 10);

      strategy.infer(10);
      const desire = strategy.infer(12); // direction = 2, below threshold 10

      expect(desire.strength).toBe(0);
    });

    it('errorMinimizationDesire infers error magnitude as strength', () => {
      const strategy = errorMinimizationDesire<number>(
        (obs) => Math.abs(obs - 100)
      );
      const desire = strategy.infer(90); // error = 10

      expect(desire.strength).toBe(10 / 11);
      const desire2 = strategy.infer(50); // error = 50
      expect(desire2.strength).toBeGreaterThan(desire.strength);
    });

    it('desire strategies read inferredAt from the injected clock', () => {
      const directional = directionalDesire((curr, prev) => curr - prev, 0, () => 7);
      const errorMin = errorMinimizationDesire<number>((obs) => obs, () => 8);

      expect(directional.infer(10).inferredAt).toBe(7); // first observation
      expect(directional.infer(15).inferredAt).toBe(7);
      expect(errorMin.infer(10).inferredAt).toBe(8);
    });

    it('desires carry inferredAt timestamp', () => {
      const before = Date.now();
      const strategy = errorMinimizationDesire<number>((obs) => obs);
      const desire = strategy.infer(10);
      const after = Date.now();

      expect(desire.inferredAt).toBeGreaterThanOrEqual(before);
      expect(desire.inferredAt).toBeLessThanOrEqual(after);
    });
  });

  describe('rationalizer', () => {
    it('linearRationalizer interpolates between belief and desire', () => {
      const interpolate = (b: number, d: number, step: number) =>
        b + (d - b) * step;
      const rat = linearRationalizer<number>(interpolate, 0.5);

      const pred = rat.predict(
        { content: 10, inferredAt: 0, confidence: 1 } as Belief<number>,
        { content: 20, inferredAt: 0, strength: 1 } as Desire<number>
      );

      expect(pred.prediction).toBe(15); // 10 + (20-10)*0.5
    });

    it('prediction carries stance level intentional', () => {
      const rat = linearRationalizer<number>((b) => b, 1);
      const pred = rat.predict(
        { content: 10, inferredAt: 0, confidence: 1 } as Belief<number>,
        { content: 20, inferredAt: 0, strength: 1 } as Desire<number>
      );

      expect(pred.stance).toBe('intentional');
    });

    it('rationalizer confidence reflects input quality', () => {
      const rat = linearRationalizer<number>(
        (b, d, s) => b + (d - b) * s,
        0.5
      );

      const highConf = rat.predict(
        { content: 10, inferredAt: 0, confidence: 0.9 } as Belief<number>,
        { content: 20, inferredAt: 0, strength: 0.8 } as Desire<number>
      );
      const lowConf = rat.predict(
        { content: 10, inferredAt: 0, confidence: 0.3 } as Belief<number>,
        { content: 20, inferredAt: 0, strength: 0.2 } as Desire<number>
      );

      expect(highConf.confidence).toBeGreaterThan(lowConf.confidence);
    });
  });

  describe('adapter core', () => {
    it('interpret returns belief, desire, and prediction', () => {
      const adapter = createIntentionalStanceAdapter(defaultConfig(42));

      const result = adapter.interpret();

      expect(result.belief.content).toBe(42);
      expect(result.desire.content).toBe(42);
      expect(result.desire.strength).toBe(42 / 43);
      // 42 + (42 - 42) * 0.5, confidence = min(belief 1, desire 42/43)
      expect(result.prediction).toEqual({
        prediction: 42,
        stance: 'intentional',
        confidence: 42 / 43,
      });
    });

    it('interpret reads from BehaviorTap', () => {
      let tapCalls = 0;
      const tap: BehaviorTap<number> = {
        observe: () => {
          tapCalls++;
          return tapCalls * 10;
        },
      };

      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        tap,
      });

      const r1 = adapter.interpret();
      const r2 = adapter.interpret();

      expect(r1.belief.content).toBe(10);
      expect(r2.belief.content).toBe(20);
      expect(tapCalls).toBe(2);
    });

    it('scorePrediction returns accuracy score', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>((b) => b, 1), // predicts belief
        accuracy: exactAccuracy,
      });

      adapter.interpret(); // observes 10, predicts 10
      const score = adapter.scorePrediction(10);

      expect(score).toBe(1);
    });

    it('scorePrediction returns low score for wrong prediction', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>(() => 999, 1),
        accuracy: exactAccuracy,
      });

      adapter.interpret();
      const score = adapter.scorePrediction(10);

      expect(score).toBe(0);
    });

    it('default stance is intentional', () => {
      const adapter = createIntentionalStanceAdapter(defaultConfig());
      expect(adapter.currentStance()).toBe('intentional');
    });
  });

  describe('stance hierarchy', () => {
    /** Tap emits 10; actual behavior is 0 throughout. */
    function hierarchyConfig() {
      return {
        ...defaultConfig(10),
        accuracy: exactAccuracy,
        demotionThreshold: 0.5,
        windowSize: 3,
      };
    }

    const wrongRationalizer = linearRationalizer<number>(() => 999, 1);

    it('after demotion the prediction comes from the design predictor and is tagged design', () => {
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
        designPredictor: predictorOf((obs) => obs + 1, 0.7),
      });

      const before = adapter.interpret().prediction;
      expect(before.prediction).toBe(999);
      expect(before.stance).toBe('intentional');

      adapter.scorePrediction(0);
      runCycles(adapter, 2);

      expect(adapter.currentStance()).toBe('design');
      expect(adapter.interpret().prediction).toEqual({
        prediction: 11,
        stance: 'design',
        confidence: 0.7,
      });
    });

    it('further failure of the design predictor reaches physical', () => {
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
        designPredictor: predictorOf(() => 888),
        physicalPredictor: predictorOf((obs) => obs - 10, 0.4),
      });

      runCycles(adapter, 3);
      expect(adapter.currentStance()).toBe('design');
      expect(adapter.interpret().prediction.prediction).toBe(888);

      adapter.scorePrediction(0);
      runCycles(adapter, 2);

      expect(adapter.currentStance()).toBe('physical');
      expect(adapter.interpret().prediction).toEqual({
        prediction: 0,
        stance: 'physical',
        confidence: 0.4,
      });
      // Scores the physical prediction.
      expect(adapter.scorePrediction(0)).toBe(1);
      expect(adapter.lastAccuracy()).toBe(1);
    });

    it('stays intentional when no lower-stance predictor is supplied', () => {
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
      });

      runCycles(adapter, 9);

      expect(adapter.currentStance()).toBe('intentional');
      expect(adapter.interpret().prediction.stance).toBe('intentional');
    });

    it('demotion stops at the lowest supplied stance', () => {
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
        designPredictor: predictorOf(() => 888),
      });

      runCycles(adapter, 9);

      expect(adapter.currentStance()).toBe('design');
      expect(adapter.interpret().prediction.prediction).toBe(888);
    });

    it('demotion skips a stance with no predictor', () => {
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
        physicalPredictor: predictorOf(() => 0),
      });

      runCycles(adapter, 3);

      expect(adapter.currentStance()).toBe('physical');
    });

    it('promotes when the next higher stance predicts accurately again', () => {
      let intentionalPrediction = 999;
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: linearRationalizer<number>(() => intentionalPrediction, 1),
        designPredictor: predictorOf(() => 0), // always right
      });

      runCycles(adapter, 3);
      expect(adapter.currentStance()).toBe('design');

      // An accurate design stance does not promote by itself.
      runCycles(adapter, 6);
      expect(adapter.currentStance()).toBe('design');

      intentionalPrediction = 0;
      runCycles(adapter, 1); // its window [0, 0, 1], avg 0.33 < 0.5
      expect(adapter.currentStance()).toBe('design');
      runCycles(adapter, 1); // [0, 1, 1], avg 0.67 >= 0.5
      expect(adapter.currentStance()).toBe('intentional');
      expect(adapter.interpret().prediction.stance).toBe('intentional');
    });

    it('promotes one stance at a time, scoring only the next higher stance', () => {
      let designPrediction = 888;
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: wrongRationalizer,
        designPredictor: predictorOf(() => designPrediction),
        physicalPredictor: predictorOf(() => 0), // always right
      });

      runCycles(adapter, 6);
      expect(adapter.currentStance()).toBe('physical');

      designPrediction = 0;
      runCycles(adapter, 3);
      expect(adapter.currentStance()).toBe('design');

      // The rationalizer is still wrong: no further promotion.
      runCycles(adapter, 6);
      expect(adapter.currentStance()).toBe('design');
    });

    it('promotion takes precedence over demotion', () => {
      let intentionalPrediction = 999;
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: linearRationalizer<number>(() => intentionalPrediction, 1),
        designPredictor: predictorOf(() => 888), // always wrong
        physicalPredictor: predictorOf(() => 0),
      });

      runCycles(adapter, 3);
      expect(adapter.currentStance()).toBe('design');

      // Design fails and the rationalizer succeeds over the same window.
      intentionalPrediction = 0;
      runCycles(adapter, 3);
      expect(adapter.currentStance()).toBe('intentional');
    });

    it('window size limits accuracy history', () => {
      let prediction = 999;
      const adapter = createIntentionalStanceAdapter({
        ...hierarchyConfig(),
        rationalizer: linearRationalizer<number>(() => prediction, 1),
        designPredictor: predictorOf((obs) => obs),
      });

      // 2 wrong: window not full, no demotion
      runCycles(adapter, 2);
      expect(adapter.currentStance()).toBe('intentional');

      // 1 right: window [0, 0, 1], avg 0.33 < 0.5
      prediction = 0;
      runCycles(adapter, 1);

      expect(adapter.currentStance()).toBe('design');
    });
  });

  describe('anti-Cartesian', () => {
    it('BehaviorTap cannot mutate wrapped system', () => {
      const system = { value: 42, secret: 'unchanged' };
      const tap: BehaviorTap<number> = {
        observe: () => system.value,
      };

      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        tap,
      });

      for (let i = 0; i < 10; i++) {
        adapter.interpret();
        adapter.scorePrediction(42);
      }

      expect(system.value).toBe(42);
      expect(system.secret).toBe('unchanged');
    });

    it('adapter has no side effects on wrapped system behavior', () => {
      let counter = 0;
      const systemStep = () => ++counter;

      counter = 0;
      const baseline = [systemStep(), systemStep(), systemStep()];

      counter = 0;
      const tap: BehaviorTap<number> = { observe: systemStep };
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        tap,
      });

      const throughAdapter: number[] = [];
      for (let i = 0; i < 3; i++) {
        const result = adapter.interpret();
        throughAdapter.push(result.belief.content);
      }

      expect(throughAdapter).toEqual(baseline);
    });

    it('adapter works identically on simulated behavior (substrate independence)', () => {
      const layer = createNumericPredictor(5);
      const sim = predictiveLayerAsSimulator(layer);

      const simulatedValues = [10, 20, 30].map((v) => sim.simulate(v));
      let idx = 0;

      const tap: BehaviorTap<number> = {
        observe: () => simulatedValues[idx++],
      };

      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        tap,
      });

      const r1 = adapter.interpret();
      const r2 = adapter.interpret();

      expect(r1.belief.content).toBe(15); // simulate(10) = 15
      expect(r2.belief.content).toBe(25); // simulate(20) = 25
    });
  });

  describe('composition bridges', () => {
    it('stanceAsSelfReport produces valid SelfReport for Observer', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>((b) => b, 1),
        accuracy: numericAccuracy,
      });

      adapter.interpret();
      adapter.scorePrediction(10);

      const report = stanceAsSelfReport(adapter, () => 7);

      expect(report).toEqual({
        content: 1,
        source: 'intentional-stance-adapter',
        timestamp: 7,
        confidence: 1,
      });
    });

    it('stanceAsSelfReport reflects current accuracy', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>((b) => b, 1),
        accuracy: exactAccuracy,
      });

      adapter.interpret();
      adapter.scorePrediction(10);
      const goodReport = stanceAsSelfReport(adapter);

      const badAdapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>(() => 999, 1),
        accuracy: exactAccuracy,
      });

      badAdapter.interpret();
      badAdapter.scorePrediction(10);
      const badReport = stanceAsSelfReport(badAdapter);

      expect(goodReport.confidence).toBeGreaterThan(badReport.confidence);
    });
  });
});
