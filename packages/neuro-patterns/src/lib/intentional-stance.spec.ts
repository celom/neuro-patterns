import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
  trendBelief,
  directionalDesire,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
  INTENTIONAL_STANCE_ADAPTER,
  type BehaviorTap,
  type Belief,
  type Desire,
} from './intentional-stance.js';
import { predictiveLayerAsSimulator } from './counterfactual-engine.js';
import type { PredictiveLayer } from './predictive-loop.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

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

/** Predictive layer with learnable bias — reused from composition helpers. */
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

describe('Intentional Stance Adapter', () => {
  // -----------------------------------------------------------------------
  // Belief inference strategies
  // -----------------------------------------------------------------------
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
      expect(strategy.infer(8).content).toBe(6); // avg(4,6,8) — window slides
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

    it('beliefs carry inferredAt timestamp', () => {
      const before = Date.now();
      const strategy = latestOutputBelief<number>();
      const belief = strategy.infer(10);
      const after = Date.now();

      expect(belief.inferredAt).toBeGreaterThanOrEqual(before);
      expect(belief.inferredAt).toBeLessThanOrEqual(after);
    });
  });

  // -----------------------------------------------------------------------
  // Desire inference strategies
  // -----------------------------------------------------------------------
  describe('desire inference', () => {
    it('directionalDesire infers trend from consecutive observations', () => {
      const direction = (curr: number, prev: number) => curr - prev;
      const strategy = directionalDesire<number>(direction);

      strategy.infer(10); // first observation — no direction yet
      const desire = strategy.infer(15); // direction = +5

      expect(desire.strength).toBeGreaterThan(0);
      // Projects continuation: content > current observation
      expect(desire.content).toBeGreaterThan(15);
    });

    it('directionalDesire below threshold yields zero strength', () => {
      const direction = (curr: number, prev: number) => curr - prev;
      const strategy = directionalDesire<number>(direction, 10);

      strategy.infer(10);
      const desire = strategy.infer(12); // direction = 2, below threshold 10

      expect(desire.strength).toBe(0);
    });

    it('errorMinimizationDesire infers error magnitude as strength', () => {
      const strategy = errorMinimizationDesire<number>(
        (obs) => Math.abs(obs - 100)
      );
      const desire = strategy.infer(90); // error = 10

      expect(desire.strength).toBeGreaterThan(0);
      // Larger error → stronger desire
      const desire2 = strategy.infer(50); // error = 50
      expect(desire2.strength).toBeGreaterThan(desire.strength);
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

  // -----------------------------------------------------------------------
  // Rationalizer
  // -----------------------------------------------------------------------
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
      const rat = linearRationalizer<number>((b, d, s) => b, 1);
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

  // -----------------------------------------------------------------------
  // Adapter core
  // -----------------------------------------------------------------------
  describe('adapter core', () => {
    it('interpret returns belief, desire, and prediction', () => {
      const adapter = createIntentionalStanceAdapter(defaultConfig(42));

      const result = adapter.interpret();

      expect(result.belief).toBeDefined();
      expect(result.desire).toBeDefined();
      expect(result.prediction).toBeDefined();
      expect(result.belief.content).toBe(42);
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

      expect(score).toBe(1); // perfect match
    });

    it('scorePrediction returns low score for wrong prediction', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>(() => 999, 1), // predicts 999
        accuracy: exactAccuracy,
      });

      adapter.interpret();
      const score = adapter.scorePrediction(10);

      expect(score).toBe(0); // wrong
    });

    it('default stance is intentional', () => {
      const adapter = createIntentionalStanceAdapter(defaultConfig());
      expect(adapter.currentStance()).toBe('intentional');
    });
  });

  // -----------------------------------------------------------------------
  // Stance demotion
  // -----------------------------------------------------------------------
  describe('stance demotion', () => {
    it('demotes from intentional to design on low accuracy', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        rationalizer: linearRationalizer<number>(() => 999, 1),
        accuracy: exactAccuracy,
        demotionThreshold: 0.5,
        windowSize: 3,
      });

      for (let i = 0; i < 3; i++) {
        adapter.interpret();
        adapter.scorePrediction(0); // always wrong
      }

      expect(adapter.currentStance()).toBe('design');
    });

    it('further demotes from design to physical', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        rationalizer: linearRationalizer<number>(() => 999, 1),
        accuracy: exactAccuracy,
        demotionThreshold: 0.5,
        windowSize: 3,
      });

      // Fill window twice to trigger two demotions
      for (let i = 0; i < 6; i++) {
        adapter.interpret();
        adapter.scorePrediction(0);
      }

      expect(adapter.currentStance()).toBe('physical');
    });

    it('promotes back on improved accuracy', () => {
      let prediction = 999;
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        rationalizer: linearRationalizer<number>(() => prediction, 1),
        accuracy: exactAccuracy,
        demotionThreshold: 0.5,
        windowSize: 3,
      });

      // Demote
      for (let i = 0; i < 3; i++) {
        adapter.interpret();
        adapter.scorePrediction(0);
      }
      expect(adapter.currentStance()).toBe('design');

      // Improve — predictions now correct
      prediction = 0;
      for (let i = 0; i < 3; i++) {
        adapter.interpret();
        adapter.scorePrediction(0);
      }
      expect(adapter.currentStance()).toBe('intentional');
    });

    it('window size limits accuracy history', () => {
      let prediction = 999;
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(),
        rationalizer: linearRationalizer<number>(() => prediction, 1),
        accuracy: exactAccuracy,
        demotionThreshold: 0.5,
        windowSize: 3,
      });

      // 2 wrong (not enough to fill window and trigger demotion alone)
      adapter.interpret();
      adapter.scorePrediction(0);
      adapter.interpret();
      adapter.scorePrediction(0);

      // 1 right — window is [0, 0, 1], avg = 0.33 < 0.5
      prediction = 0;
      adapter.interpret();
      adapter.scorePrediction(0);

      // Should still demote because 2/3 wrong
      expect(adapter.currentStance()).toBe('design');
    });
  });

  // -----------------------------------------------------------------------
  // Anti-Cartesian enforcement
  // -----------------------------------------------------------------------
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

      // Run adapter many times
      for (let i = 0; i < 10; i++) {
        adapter.interpret();
        adapter.scorePrediction(42);
      }

      // System is untouched
      expect(system.value).toBe(42);
      expect(system.secret).toBe('unchanged');
    });

    it('adapter has no side effects on wrapped system behavior', () => {
      let counter = 0;
      const systemStep = () => ++counter;

      // Run system alone: 3 steps
      counter = 0;
      const baseline = [systemStep(), systemStep(), systemStep()];

      // Run system through adapter: 3 steps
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

      // Sequences are identical — adapter is purely observational
      expect(throughAdapter).toEqual(baseline);
    });

    it('adapter works identically on simulated behavior (substrate independence)', () => {
      // Use a counterfactual engine simulator as the behavior source
      const layer = createNumericPredictor(5);
      const sim = predictiveLayerAsSimulator(layer);

      // Simulate hypothetical behavior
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

      // Adapter produces beliefs from simulated behavior
      expect(r1.belief.content).toBe(15); // simulate(10) = 15
      expect(r2.belief.content).toBe(25); // simulate(20) = 25
    });
  });

  // -----------------------------------------------------------------------
  // Composition bridges
  // -----------------------------------------------------------------------
  describe('composition bridges', () => {
    it('stanceAsSelfReport produces valid SelfReport for Observer', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>((b) => b, 1),
        accuracy: numericAccuracy,
      });

      adapter.interpret();
      adapter.scorePrediction(10);

      const report = stanceAsSelfReport(adapter);

      expect(report.source).toBe('intentional-stance-adapter');
      expect(report.confidence).toBeGreaterThanOrEqual(0);
      expect(report.confidence).toBeLessThanOrEqual(1);
      expect(report.timestamp).toBeGreaterThan(0);
    });

    it('stanceAsSelfReport reflects current accuracy', () => {
      const adapter = createIntentionalStanceAdapter({
        ...defaultConfig(10),
        rationalizer: linearRationalizer<number>((b) => b, 1),
        accuracy: exactAccuracy,
      });

      // Perfect predictions
      adapter.interpret();
      adapter.scorePrediction(10);
      const goodReport = stanceAsSelfReport(adapter);

      // Now make adapter with wrong predictions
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

  // -----------------------------------------------------------------------
  // Pattern descriptor
  // -----------------------------------------------------------------------
  describe('pattern descriptor', () => {
    it('has all required fields', () => {
      expect(INTENTIONAL_STANCE_ADAPTER.name).toBe(
        'Intentional Stance Adapter'
      );
      expect(INTENTIONAL_STANCE_ADAPTER.intent).toBeTruthy();
      expect(INTENTIONAL_STANCE_ADAPTER.motivation).toBeTruthy();
      expect(
        Object.keys(INTENTIONAL_STANCE_ADAPTER.participants).length
      ).toBeGreaterThanOrEqual(5);
      expect(
        INTENTIONAL_STANCE_ADAPTER.collaborations.length
      ).toBeGreaterThan(0);
      expect(
        INTENTIONAL_STANCE_ADAPTER.consequences.benefits.length
      ).toBeGreaterThan(0);
      expect(
        INTENTIONAL_STANCE_ADAPTER.consequences.liabilities.length
      ).toBeGreaterThan(0);
      expect(INTENTIONAL_STANCE_ADAPTER.knownUses.length).toBeGreaterThan(0);
    });

    it('relatedPatterns includes all existing patterns', () => {
      const expected = [
        'Predictive Loop',
        'Pandemonium Engine',
        'Global Workspace Broadcast',
        'Memory Consolidation Loop',
        'Heterophenomenological Observer',
        'Adaptive Repertoire',
        'Neuromodulatory Dial',
        'Narrative Self Aggregator',
        'Repertoire of Counterfactuals',
      ];
      for (const name of expected) {
        expect(INTENTIONAL_STANCE_ADAPTER.relatedPatterns).toContain(name);
      }
    });
  });
});
