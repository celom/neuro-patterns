import {
  createPandemonium,
  winnerTakeAll,
  topK,
  softmax,
  type Demon,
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
  });
});

