import {
  createObserver,
  absoluteDivergence,
  confidenceWeightedDivergence,
  thresholdDivergence,
} from './heterophenomenological-observer.js';

describe('Heterophenomenological Observer', () => {
  describe('data collection', () => {
    it('collects reports and observations independently', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      observer.collectReport({
        content: 100,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });

      observer.collectObservation({
        content: 50,
        probe: 'quality-evaluator',
        timestamp: 0,
      });

      expect(observer.reports()).toHaveLength(1);
      expect(observer.reports()[0].content).toBe(100);
      expect(observer.observations()).toHaveLength(1);
      expect(observer.observations()[0].content).toBe(50);
    });
  });

  describe('divergence detection', () => {
    it('detects divergence when report contradicts observation', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      observer.collectReport({
        content: 100,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 50,
        probe: 'quality-evaluator',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBe(50);
      expect(divergences[0].report.content).toBe(100);
      expect(divergences[0].observation.content).toBe(50);
    });

    it('returns no divergence when report matches observation', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      observer.collectReport({
        content: 42,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 42,
        probe: 'external-probe',
        timestamp: 0,
      });

      expect(observer.detectDivergences()).toHaveLength(0);
    });

    it('does not compare pairs outside the time window', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      observer.collectReport({
        content: 100,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 50,
        probe: 'quality-evaluator',
        timestamp: 100, // far outside window of 10
      });

      expect(observer.detectDivergences()).toHaveLength(0);
    });
  });

  describe('divergence strategies', () => {
    it('confidenceWeightedDivergence amplifies by confidence', () => {
      const observer = createObserver<number>({
        strategy: confidenceWeightedDivergence(10),
      });

      // High confidence, large divergence -> amplified
      observer.collectReport({
        content: 100,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.95,
      });
      observer.collectObservation({
        content: 50,
        probe: 'quality-evaluator',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      // |100 - 50| * 0.95 = 47.5
      expect(divergences[0].magnitude).toBeCloseTo(47.5);
    });

    it('confidenceWeightedDivergence produces small magnitude for low confidence', () => {
      const observer = createObserver<number>({
        strategy: confidenceWeightedDivergence(10),
      });

      observer.collectReport({
        content: 100,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.1,
      });
      observer.collectObservation({
        content: 50,
        probe: 'quality-evaluator',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      // |100 - 50| * 0.1 = 5.0
      expect(divergences[0].magnitude).toBeCloseTo(5.0);
    });

    it('thresholdDivergence filters sub-threshold noise', () => {
      const observer = createObserver<number>({
        strategy: thresholdDivergence(10, 5),
      });

      observer.collectReport({
        content: 100,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 98,
        probe: 'external-probe',
        timestamp: 0,
      });

      // |100 - 98| = 2, below threshold of 5 -> magnitude 0
      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(0);
    });

    it('thresholdDivergence passes above-threshold divergences', () => {
      const observer = createObserver<number>({
        strategy: thresholdDivergence(10, 5),
      });

      observer.collectReport({
        content: 100,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 90,
        probe: 'external-probe',
        timestamp: 0,
      });

      // |100 - 90| = 10, above threshold of 5
      const divergences = observer.detectDivergences();
      expect(divergences).toHaveLength(1);
      expect(divergences[0].magnitude).toBe(10);
    });
  });

  describe('counterfactual probe', () => {
    it('detects divergences invisible to direct comparison', () => {
      // Self-report and observation have the same value (no direct divergence),
      // but the counterfactual probe reveals an inconsistency:
      // "IF the self-report is accurate, THEN we'd expect double the value"
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        counterfactualProbe: {
          expectedObservation(report) {
            // If this report is true, we'd expect to observe double the value
            return { content: report.content * 2, probe: 'counterfactual', timestamp: report.timestamp };
          },
        },
      });

      observer.collectReport({
        content: 50,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 50,
        probe: 'external-probe',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      // Direct comparison: |50 - 50| = 0 -> no divergence
      // Counterfactual: expected observation is 100, actual is 50 -> |100 - 50| = 50
      const counterfactualDivergences = divergences.filter(
        (d) => d.report.source.startsWith('counterfactual:')
      );
      expect(counterfactualDivergences).toHaveLength(1);
      expect(counterfactualDivergences[0].magnitude).toBe(50);
    });

    it('tags counterfactual divergences with source prefix', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        counterfactualProbe: {
          expectedObservation(report) {
            return { content: report.content + 100, probe: 'counterfactual', timestamp: report.timestamp };
          },
        },
      });

      observer.collectReport({
        content: 0,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 0,
        probe: 'probe',
        timestamp: 0,
      });

      const divergences = observer.detectDivergences();
      const cf = divergences.filter((d) => d.report.source.startsWith('counterfactual:'));
      expect(cf).toHaveLength(1);
      expect(cf[0].report.source).toBe('counterfactual:pandemonium');
    });
  });

  describe('modulation feedback', () => {
    it('emits modulation signals to registered targets above threshold', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 5,
      });

      const received: Array<{ target: string; adjustment: number }> = [];
      observer.registerModulationTarget('predictive-loop', {
        onModulation(signal) {
          received.push({ target: signal.target, adjustment: signal.adjustment });
        },
      });

      observer.collectReport({
        content: 100,
        source: 'predictive-loop',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 50,
        probe: 'external-probe',
        timestamp: 0,
      });

      // observe() detects divergences AND emits modulation signals
      const divergences = observer.observe();
      expect(divergences).toHaveLength(1);
      expect(received).toHaveLength(1);
      expect(received[0].target).toBe('predictive-loop');
    });

    it('does not emit modulation when divergence is below threshold', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 100,
      });

      const received: unknown[] = [];
      observer.registerModulationTarget('pandemonium', {
        onModulation(signal) {
          received.push(signal);
        },
      });

      observer.collectReport({
        content: 100,
        source: 'pandemonium',
        timestamp: 0,
        confidence: 0.9,
      });
      observer.collectObservation({
        content: 50,
        probe: 'external-probe',
        timestamp: 0,
      });

      observer.observe();
      expect(received).toHaveLength(0);
    });

    it('emits to all registered targets', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 0,
      });

      const targetA: unknown[] = [];
      const targetB: unknown[] = [];
      observer.registerModulationTarget('targetA', {
        onModulation(signal) { targetA.push(signal); },
      });
      observer.registerModulationTarget('targetB', {
        onModulation(signal) { targetB.push(signal); },
      });

      observer.collectReport({
        content: 100,
        source: 'some-system',
        timestamp: 0,
        confidence: 0.8,
      });
      observer.collectObservation({
        content: 50,
        probe: 'probe',
        timestamp: 0,
      });

      observer.observe();
      expect(targetA).toHaveLength(1);
      expect(targetB).toHaveLength(1);
    });

    it('clamps adjustment to [-1, 1] range', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 0,
      });

      let receivedAdjustment = 0;
      observer.registerModulationTarget('target', {
        onModulation(signal) { receivedAdjustment = signal.adjustment; },
      });

      observer.collectReport({
        content: 500,
        source: 'system',
        timestamp: 0,
        confidence: 1,
      });
      observer.collectObservation({
        content: 0,
        probe: 'probe',
        timestamp: 0,
      });

      observer.observe();
      expect(receivedAdjustment).toBe(1);
    });

    it('adjusts an external parameter in response to divergence', () => {
      // Proves the feedback loop is load-bearing: remove it and the
      // parameter stays at its initial value.
      let temperature = 0.1;

      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 0.3,
      });

      observer.registerModulationTarget('target', {
        onModulation(signal) {
          temperature += 0.5 * signal.adjustment;
        },
      });

      observer.collectReport({
        content: 0.95,
        source: 'system',
        timestamp: 0,
        confidence: 0.95,
      });
      observer.collectObservation({
        content: 0.2,
        probe: 'quality-evaluator',
        timestamp: 0,
      });

      observer.observe();

      expect(temperature).toBeGreaterThan(0.1);
    });
  });

  describe('anti-Cartesian safeguards', () => {
    it('Observer with null-returning strategy produces no divergences', () => {
      // A strategy that always returns null means nothing is comparable.
      // The Observer should produce zero divergences — it has no
      // intrinsic intelligence, only what the strategy provides.
      const observer = createObserver<number>({
        strategy: {
          compare() {
            return null;
          },
        },
      });

      observer.collectReport({
        content: 100,
        source: 'system',
        timestamp: 0,
        confidence: 1,
      });
      observer.collectObservation({
        content: 0,
        probe: 'probe',
        timestamp: 0,
      });

      expect(observer.detectDivergences()).toHaveLength(0);
    });

    it('Observer does not modify collected data across observe cycles', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        modulationThreshold: 0,
      });

      // Register a target so modulation actually fires
      const signals: number[] = [];
      observer.registerModulationTarget('target', {
        onModulation(signal) {
          signals.push(signal.adjustment);
        },
      });

      observer.collectReport({
        content: 42,
        source: 'system',
        timestamp: 0,
        confidence: 0.5,
      });
      observer.collectObservation({
        content: 100,
        probe: 'probe',
        timestamp: 0,
      });

      // Run multiple observe cycles that detect divergences and emit signals
      observer.observe();
      observer.observe();

      // Collections unchanged despite active observe cycles
      expect(observer.reports()).toHaveLength(1);
      expect(observer.reports()[0].content).toBe(42);
      expect(observer.observations()).toHaveLength(1);
      expect(observer.observations()[0].content).toBe(100);
      // The one pair signalled once: |42 - 100| clamped to 1
      expect(signals).toEqual([1]);
    });
  });

  describe('repeated observe cycles', () => {
    it('signals a report/observation pair once across repeated observe() calls', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });
      const signalled: number[] = [];
      observer.registerModulationTarget('target', {
        onModulation(signal) {
          signalled.push(signal.divergence.magnitude);
        },
      });

      observer.collectReport({ content: 100, source: 'system', timestamp: 0, confidence: 1 });
      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 0 });

      const perCall = [observer.observe(), observer.observe(), observer.observe()];

      expect(signalled).toEqual([50]);
      expect(perCall.map((divergences) => divergences.length)).toEqual([1, 0, 0]);
    });

    it('pairs a late observation with a retained earlier report', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });
      const signalled: Array<[number, number]> = [];
      observer.registerModulationTarget('target', {
        onModulation({ divergence }) {
          signalled.push([divergence.report.content, divergence.observation.content]);
        },
      });

      observer.collectReport({ content: 100, source: 'system', timestamp: 0, confidence: 1 });
      expect(observer.observe()).toEqual([]);

      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 1 });
      observer.observe();
      observer.collectObservation({ content: 70, probe: 'probe', timestamp: 2 });
      observer.observe();
      observer.observe();

      expect(signalled).toEqual([
        [100, 50],
        [100, 70],
      ]);
    });

    it('signals a counterfactual divergence once', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        counterfactualProbe: {
          expectedObservation(report) {
            return { content: report.content * 2, probe: 'counterfactual', timestamp: report.timestamp };
          },
        },
      });
      const sources: string[] = [];
      observer.registerModulationTarget('target', {
        onModulation({ divergence }) {
          sources.push(divergence.report.source);
        },
      });

      observer.collectReport({ content: 50, source: 'system', timestamp: 0, confidence: 1 });
      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 0 });
      observer.observe();
      observer.observe();

      expect(sources).toEqual(['counterfactual:system']);
    });

    it('detectDivergences() covers every retained pair after observe()', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });
      const signalled: number[] = [];
      observer.registerModulationTarget('target', {
        onModulation(signal) {
          signalled.push(signal.divergence.magnitude);
        },
      });

      observer.collectReport({ content: 100, source: 'system', timestamp: 0, confidence: 1 });
      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 0 });
      observer.observe();
      observer.collectObservation({ content: 70, probe: 'probe', timestamp: 1 });

      expect(observer.detectDivergences().map((d) => d.magnitude)).toEqual([50, 30]);
      // detectDivergences() left the new pair for observe()
      expect(observer.observe().map((d) => d.magnitude)).toEqual([30]);
      expect(signalled).toEqual([50, 30]);
    });
  });

  describe('bounded history', () => {
    it('retains the newest `capacity` reports and observations', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        capacity: 3,
      });

      for (let i = 0; i < 5; i++) {
        observer.collectReport({ content: i, source: 'system', timestamp: i, confidence: 1 });
        observer.collectObservation({ content: i * 10, probe: 'probe', timestamp: i });
        observer.observe();
      }

      expect(observer.reports().map((r) => r.content)).toEqual([2, 3, 4]);
      expect(observer.observations().map((o) => o.content)).toEqual([20, 30, 40]);
    });

    it('stops pairing an evicted report', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        capacity: 1,
      });

      observer.collectReport({ content: 100, source: 'system', timestamp: 0, confidence: 1 });
      observer.collectReport({ content: 60, source: 'system', timestamp: 0, confidence: 1 });
      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 0 });

      expect(observer.observe().map((d) => d.report.content)).toEqual([60]);
    });

    it('defaults capacity to 256', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
      });

      for (let i = 0; i < 300; i++) {
        observer.collectReport({ content: i, source: 'system', timestamp: i, confidence: 1 });
      }

      expect(observer.reports()).toHaveLength(256);
      expect(observer.reports()[0].content).toBe(44);
    });
  });

  describe('time base', () => {
    it('stamps detectedAt from the injected clock', () => {
      const observer = createObserver<number>({
        strategy: absoluteDivergence(10),
        clock: () => 1234,
      });

      observer.collectReport({ content: 100, source: 'system', timestamp: 1230, confidence: 1 });
      observer.collectObservation({ content: 50, probe: 'probe', timestamp: 1231 });

      expect(observer.observe().map((d) => d.detectedAt)).toEqual([1234]);
    });
  });
});
