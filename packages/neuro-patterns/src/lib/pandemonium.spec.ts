import {
  createPandemonium,
  winnerTakeAll,
  topK,
  softmax,
  type Demon,
  type InhibitionStrategy,
} from './pandemonium.js';

function createClassifierDemon(
  label: string,
  strengthFn: (input: string) => number
): Demon<string, string> {
  return {
    evaluate(input: string) {
      return { output: label, strength: strengthFn(input) };
    },
  };
}

describe('Pandemonium', () => {
  const demons: Demon<string, string>[] = [
    createClassifierDemon('greeting', (s) => (s.includes('hello') ? 0.9 : 0.1)),
    createClassifierDemon('question', (s) => (s.includes('?') ? 0.8 : 0.2)),
    createClassifierDemon('command', (s) => (s.includes('!') ? 0.7 : 0.3)),
  ];

  describe('winnerTakeAll', () => {
    it('should select the highest-strength bid', () => {
      const p = createPandemonium(demons, winnerTakeAll());
      const results = p.compete('hello world');
      expect(results).toHaveLength(1);
      expect(results[0].output).toBe('greeting');
      expect(results[0].strength).toBe(0.9);
    });

    it('should return a different winner for different inputs', () => {
      const p = createPandemonium(demons, winnerTakeAll());
      const results = p.compete('what is this?');
      expect(results).toHaveLength(1);
      expect(results[0].output).toBe('question');
    });

    it('should return empty array for no demons', () => {
      const p = createPandemonium([], winnerTakeAll<string>());
      expect(p.compete('test')).toEqual([]);
    });
  });

  describe('topK', () => {
    it('should return the top K bids sorted by strength', () => {
      const p = createPandemonium(demons, topK(2));
      const results = p.compete('hello world');
      expect(results).toHaveLength(2);
      expect(results[0].strength).toBeGreaterThanOrEqual(results[1].strength);
    });

    it('should return all bids when K exceeds demon count', () => {
      const p = createPandemonium(demons, topK(10));
      const results = p.compete('test');
      expect(results).toHaveLength(3);
    });

    it('should return exactly K bids when K is less than demon count', () => {
      const p = createPandemonium(demons, topK(1));
      const results = p.compete('hello world');
      expect(results).toHaveLength(1);
    });
  });

  describe('competeWithTrace', () => {
    it('rawBids contains all demon bids', () => {
      const p = createPandemonium(demons, winnerTakeAll());
      const trace = p.competeWithTrace('hello world');
      expect(trace.rawBids).toHaveLength(3);
      const outputs = trace.rawBids.map((b) => b.output).sort();
      expect(outputs).toEqual(['command', 'greeting', 'question']);
    });

    it('selected matches compete() output', () => {
      // Use deterministic demons so both calls produce the same result
      const deterministic: Demon<string, string>[] = [
        { evaluate: () => ({ output: 'a', strength: 0.9 }) },
        { evaluate: () => ({ output: 'b', strength: 0.5 }) },
        { evaluate: () => ({ output: 'c', strength: 0.2 }) },
      ];
      const strategy = winnerTakeAll<string>();
      const p = createPandemonium(deterministic, strategy);
      const trace = p.competeWithTrace('x');
      const direct = p.compete('x');
      expect(trace.selected).toEqual(direct);
    });

    it('partition invariant: rawBids = selected ∪ suppressed', () => {
      const p = createPandemonium(demons, topK(2));
      const trace = p.competeWithTrace('hello world');
      expect(trace.rawBids.length).toBe(
        trace.selected.length + trace.suppressed.length
      );
      const selectedOutputs = new Set(trace.selected.map((b) => b.output));
      const suppressedOutputs = new Set(trace.suppressed.map((b) => b.output));
      // Disjoint: no output in both sets
      for (const o of selectedOutputs) {
        expect(suppressedOutputs.has(o)).toBe(false);
      }
    });

    it('WTA: suppressed contains all but the winner', () => {
      const p = createPandemonium(demons, winnerTakeAll());
      const trace = p.competeWithTrace('hello world');
      expect(trace.selected).toHaveLength(1);
      expect(trace.suppressed).toHaveLength(2);
    });

    it('topK: suppressed contains bottom demons', () => {
      const p = createPandemonium(demons, topK(2));
      const trace = p.competeWithTrace('hello world');
      expect(trace.selected).toHaveLength(2);
      expect(trace.suppressed).toHaveLength(1);
    });

    it('softmax: suppressed is empty (all survive)', () => {
      const p = createPandemonium(demons, softmax(1));
      const trace = p.competeWithTrace('hello world');
      expect(trace.suppressed).toHaveLength(0);
      expect(trace.selected).toHaveLength(3);
    });

    it('softmax: selected strengths sum to 1', () => {
      const p = createPandemonium(demons, softmax(1));
      const trace = p.competeWithTrace('hello world');
      const total = trace.selected.reduce((sum, b) => sum + b.strength, 0);
      expect(total).toBeCloseTo(1.0);
    });

    it('rawBids strengths reflect original demon evaluations', () => {
      const fixed: Demon<string, string>[] = [
        { evaluate: () => ({ output: 'x', strength: 0.42 }) },
        { evaluate: () => ({ output: 'y', strength: 0.77 }) },
      ];
      const p = createPandemonium(fixed, winnerTakeAll());
      const trace = p.competeWithTrace('anything');
      const x = trace.rawBids.find((b) => b.output === 'x');
      const y = trace.rawBids.find((b) => b.output === 'y');
      expect(x?.strength).toBe(0.42);
      expect(y?.strength).toBe(0.77);
    });

    it('rawBids preserve original strengths even when strategy redistributes', () => {
      const fixed: Demon<string, string>[] = [
        { evaluate: () => ({ output: 'a', strength: 0.9 }) },
        { evaluate: () => ({ output: 'b', strength: 0.1 }) },
      ];
      const p = createPandemonium(fixed, softmax(1));
      const trace = p.competeWithTrace('anything');
      const a = trace.rawBids.find((b) => b.output === 'a');
      const b = trace.rawBids.find((b) => b.output === 'b');
      expect(a?.strength).toBe(0.9);
      expect(b?.strength).toBe(0.1);
    });

    describe('suppressed when demons share an output', () => {
      const shared: Demon<string, string>[] = [
        { evaluate: () => ({ output: 'left', strength: 0.9 }) },
        { evaluate: () => ({ output: 'left', strength: 0.5 }) },
        { evaluate: () => ({ output: 'right', strength: 0.7 }) },
      ];

      it('WTA: a losing bid with the winner\'s output is suppressed', () => {
        const trace = createPandemonium(shared, winnerTakeAll()).competeWithTrace('x');
        expect(trace.selected).toEqual([{ output: 'left', strength: 0.9 }]);
        expect(trace.suppressed).toEqual([
          { output: 'left', strength: 0.5 },
          { output: 'right', strength: 0.7 },
        ]);
      });

      it('topK: a losing bid with a survivor\'s output is suppressed', () => {
        const trace = createPandemonium(shared, topK(2)).competeWithTrace('x');
        expect(trace.selected).toEqual([
          { output: 'left', strength: 0.9 },
          { output: 'right', strength: 0.7 },
        ]);
        expect(trace.suppressed).toEqual([{ output: 'left', strength: 0.5 }]);
      });

      it('softmax: suppressed is empty and raw strengths are kept', () => {
        const trace = createPandemonium(shared, softmax(1)).competeWithTrace('x');
        expect(trace.suppressed).toEqual([]);
        expect(trace.rawBids).toEqual([
          { output: 'left', strength: 0.9 },
          { output: 'left', strength: 0.5 },
          { output: 'right', strength: 0.7 },
        ]);
      });

      it('custom strategy: a survivor with a reassigned strength leaves the other raw bids suppressed', () => {
        const weakestTakesAll: InhibitionStrategy<string> = {
          select(bids) {
            const weakest = bids.reduce((a, b) => (b.strength < a.strength ? b : a));
            weakest.strength = 1;
            return [weakest];
          },
        };
        const trace = createPandemonium(shared, weakestTakesAll).competeWithTrace('x');
        expect(trace.selected).toEqual([{ output: 'left', strength: 1 }]);
        expect(trace.suppressed).toEqual([
          { output: 'left', strength: 0.9 },
          { output: 'right', strength: 0.7 },
        ]);
      });
    });

    it('empty demons: all arrays empty', () => {
      const p = createPandemonium([], winnerTakeAll<string>());
      const trace = p.competeWithTrace('test');
      expect(trace.rawBids).toEqual([]);
      expect(trace.selected).toEqual([]);
      expect(trace.suppressed).toEqual([]);
    });
  });

  describe('softmax', () => {
    it('should return all bids with redistributed strengths', () => {
      const p = createPandemonium(demons, softmax(1));
      const results = p.compete('hello world');
      expect(results).toHaveLength(3);
    });

    it('should produce strengths that sum to 1', () => {
      const p = createPandemonium(demons, softmax(1));
      const results = p.compete('hello world');
      const totalStrength = results.reduce((sum, b) => sum + b.strength, 0);
      expect(totalStrength).toBeCloseTo(1.0);
    });

    it('should preserve output values', () => {
      const p = createPandemonium(demons, softmax(1));
      const results = p.compete('hello world');
      const outputs = results.map((b) => b.output).sort();
      expect(outputs).toEqual(['command', 'greeting', 'question']);
    });

    it('should give highest probability to the strongest bid', () => {
      const p = createPandemonium(demons, softmax(0.1));
      const results = p.compete('hello world');
      const greeting = results.find((b) => b.output === 'greeting');
      expect(greeting).toBeDefined();
      const others = results.filter((b) => b.output !== 'greeting');
      for (const other of others) {
        expect(greeting?.strength).toBeGreaterThan(other.strength);
      }
    });

    it('should return empty array for no demons', () => {
      const p = createPandemonium([], softmax<string>(1));
      expect(p.compete('test')).toEqual([]);
    });

    it('setTemperature sharpens the distribution on the next compete()', () => {
      const fixed: Demon<string, string>[] = [
        { evaluate: () => ({ output: 'a', strength: 2 }) },
        { evaluate: () => ({ output: 'b', strength: 1 }) },
      ];
      const strategy = softmax<string>(1);
      const p = createPandemonium(fixed, strategy);
      const setTemp: (t: number) => void = strategy.setTemperature;

      expect(strategy.temperature).toBe(1);
      expect(p.compete('x')[0].strength).toBeCloseTo(1 / (1 + Math.exp(-1)));

      setTemp(0.5);

      expect(strategy.temperature).toBe(0.5);
      expect(p.compete('x')[0].strength).toBeCloseTo(1 / (1 + Math.exp(-2)));
    });
  });
});

