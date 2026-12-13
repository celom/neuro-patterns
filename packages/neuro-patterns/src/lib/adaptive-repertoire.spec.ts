/**
 * Contract of the Adaptive Repertoire JSDoc not covered by
 * adaptive-repertoire.thesis.spec.ts, and the Pandemonium bridges.
 */
import type {
  RepertoireMember,
  Contribution,
} from './adaptive-repertoire.js';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  hebbianDiversity,
  createHomeostaticRegulator,
  memberAsDemon,
  repertoireAsDemons,
} from './adaptive-repertoire.js';
import { acetylcholineToLearningRate } from './neuromodulatory-dial.js';
import { createPandemonium, winnerTakeAll } from './pandemonium.js';

function fixedMember(
  id: string,
  output: number,
  weight: number,
): RepertoireMember<number, number> {
  return {
    id,
    contribute(): Contribution<number> {
      return { output, weight, memberId: id };
    },
  };
}

describe('Adaptive Repertoire', () => {
  describe('aggregators', () => {
    it('handles empty repertoire gracefully', () => {
      const repertoire = createRepertoire({
        members: [],
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(0);
      expect(result.output).toBe(0);
      expect(result.contributors).toBe(0);
      expect(result.disagreement).toBe(0);
    });

    it('excludes zero-weight members from aggregation', () => {
      const repertoire = createRepertoire({
        members: [fixedMember('active', 50, 1), fixedMember('pruned', 999, 0)],
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(0);
      expect(result.output).toBeCloseTo(50);
      expect(result.contributors).toBe(1);
    });
  });

  describe('Hebbian diversity strategy', () => {
    /** 1 when equal, 0 at 50 apart, negative beyond. */
    const numericCoactivation = (output: number, input: number): number =>
      1 - Math.abs(output - input) / 50;

    it("a member's own weight is the LTP/LTD crossover", () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.2,
        depressionRate: 0.05,
        coactivation: numericCoactivation,
      });

      // Co-activation 1 - 10/50 = 0.8; weights below, above, and at it
      const updated = diversity.update(10, [
        { output: 20, weight: 0.5, memberId: 'below' },
        { output: 20, weight: 1.2, memberId: 'above' },
        { output: 20, weight: 0.8, memberId: 'at' },
      ]);

      expect(updated[0].weight).toBeCloseTo(0.5 + 0.2 * (0.8 - 0.5));
      expect(updated[1].weight).toBeCloseTo(1.2 + 0.05 * (0.8 - 1.2));
      expect(updated[2].weight).toBeCloseTo(0.8);
    });
  });

  describe('pruned members recover', () => {
    const outputs = { a: 1, b: 0.8, c: 0.6, d: -1, e: -0.7 };
    const population = () =>
      Object.entries(outputs).map(([id, output]) =>
        fixedMember(id, output, 0.5),
      );
    const hebbian = () =>
      hebbianDiversity<number>({
        potentiationRate: 0.2,
        depressionRate: 0.2,
        coactivation: (output, input) => output * input,
      });

    it('varied input: members of both signs hold weight after their input', () => {
      const repertoire = createRepertoire({
        members: population(),
        diversity: hebbian(),
        aggregator: weightedAverageCrossCheck(),
      });
      const holders = () =>
        Object.keys(outputs).filter(
          (id) => (repertoire.weights.get(id) ?? 0) > 0.1,
        );

      // Blocks of 5 alternating +1, -1; the last block is -1
      for (let cycle = 0; cycle < 100; cycle++) {
        repertoire.crossCheck(cycle % 10 < 5 ? 1 : -1);
      }
      expect(holders()).toEqual(['d', 'e']);

      for (let cycle = 0; cycle < 5; cycle++) repertoire.crossCheck(1);
      expect(holders()).toEqual(['a', 'b', 'c']);
    });
  });

  describe('homeostatic regulator', () => {
    it('prunes members below minimum weight', () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 10,
        minimumWeight: 0.5,
      });

      const contributions = [
        { output: 1, weight: 9.9, memberId: 'strong' },
        { output: 2, weight: 0.1, memberId: 'weak' },
      ];

      const regulated = regulator.regulate(contributions);
      const weak = regulated.find((c) => c.memberId === 'weak')!;
      const strong = regulated.find((c) => c.memberId === 'strong')!;

      // Pruned before rescaling: the survivor holds the whole budget
      expect(weak.weight).toBe(0);
      expect(strong.weight).toBeCloseTo(10);
    });

  });

  describe('weights persist across cycles', () => {
    const coactivation = (output: number, input: number): number =>
      1 - Math.abs(output - input) / 50;
    const hebbian = () =>
      hebbianDiversity<number>({
        potentiationRate: 0.1,
        depressionRate: 0.1,
        coactivation,
      });
    const pair = () => [
      fixedMember('matched', 10, 0.5),
      fixedMember('mismatched', 40, 0.5),
    ];

    it('seeds weights from the members on the first cycle', () => {
      const repertoire = createRepertoire({
        members: [fixedMember('strong', 100, 9), fixedMember('weak', 0, 1)],
        aggregator: weightedAverageCrossCheck(),
      });

      expect(repertoire.weights.size).toBe(0);
      repertoire.crossCheck(0);

      expect([...repertoire.weights]).toEqual([
        ['strong', 9],
        ['weak', 1],
      ]);
    });

    it('setLearningRate plugs into the acetylcholine gain function', () => {
      const repertoire = createRepertoire({
        members: pair(),
        diversity: hebbian(),
        aggregator: weightedAverageCrossCheck(),
      });
      expect(repertoire.learningRate).toBe(1);

      const gain = acetylcholineToLearningRate(
        repertoire.setLearningRate,
        0,
        0.5,
      );

      gain.apply(0.2);
      expect(repertoire.learningRate).toBeCloseTo(0.1);
      repertoire.crossCheck(10);
      const lowChange = repertoire.weights.get('matched')! - 0.5;

      gain.apply(1);
      expect(repertoire.learningRate).toBeCloseTo(0.5);
      const before = repertoire.weights.get('matched')!;
      repertoire.crossCheck(10);
      const highChange = repertoire.weights.get('matched')! - before;

      expect(lowChange).toBeCloseTo(0.1 * 0.05);
      expect(highChange).toBeGreaterThan(lowChange * 4);
    });
  });

  describe('nursery composition: repertoireAsDemons bridge', () => {
    const trainedRepertoire = () => {
      const repertoire = createRepertoire({
        // 'loud' starts heavier but mismatches the input
        members: [
          fixedMember('loud', 40, 1.2),
          fixedMember('matched', 10, 0.6),
        ],
        diversity: hebbianDiversity<number>({
          potentiationRate: 0.1,
          depressionRate: 0.1,
          coactivation: (output, input) => 1 - Math.abs(output - input) / 50,
        }),
        aggregator: weightedAverageCrossCheck(),
      });
      for (let cycle = 0; cycle < 50; cycle++) repertoire.crossCheck(10);
      return repertoire;
    };

    it('demons bid with the trained weight', () => {
      const repertoire = trainedRepertoire();
      const [loud, matched] = repertoireAsDemons(repertoire);

      const trainedLoud = repertoire.weights.get('loud')!;
      const trainedMatched = repertoire.weights.get('matched')!;
      // Weights approach co-activation: 1 - 30/50 = 0.4 for 'loud', 1 for 'matched'
      expect(trainedLoud).toBeCloseTo(0.4, 1);
      expect(trainedMatched).toBeCloseTo(1, 1);

      expect(loud.evaluate(10)).toEqual({ output: 40, strength: trainedLoud });
      expect(matched.evaluate(10)).toEqual({
        output: 10,
        strength: trainedMatched,
      });
    });

    it('training changes which member wins the Pandemonium', () => {
      const repertoire = trainedRepertoire();

      const untrained = createPandemonium(
        repertoire.members.map(memberAsDemon),
        winnerTakeAll(),
      ).compete(10);
      const trained = createPandemonium(
        repertoireAsDemons(repertoire),
        winnerTakeAll(),
      ).compete(10);

      expect(untrained.map((bid) => bid.output)).toEqual([40]);
      expect(trained.map((bid) => bid.output)).toEqual([10]);
    });

    it('bids with the contributed weight before the first cycle', () => {
      const repertoire = createRepertoire({
        members: [fixedMember('expert', 42, 0.8)],
        aggregator: weightedAverageCrossCheck(),
      });

      const [demon] = repertoireAsDemons(repertoire);
      expect(demon.evaluate(0)).toEqual({ output: 42, strength: 0.8 });
    });
  });

  describe('nursery composition: memberAsDemon bridge', () => {
    it('converts a RepertoireMember into a Pandemonium Demon', () => {
      const member = fixedMember('expert', 42, 0.8);
      const demon = memberAsDemon(member);

      const bid = demon.evaluate(0);
      expect(bid.output).toBe(42);
      expect(bid.strength).toBe(0.8);
    });

    it('repertoire members can graduate into a Pandemonium', () => {
      const members = [
        fixedMember('strong', 100, 0.9),
        fixedMember('weak', 50, 0.1),
      ];

      const demons = members.map(memberAsDemon);
      const pandemonium = createPandemonium(demons, winnerTakeAll());
      const bids = pandemonium.compete(0);

      expect(bids).toHaveLength(1);
      expect(bids[0].output).toBe(100);
      expect(bids[0].strength).toBe(0.9);
    });
  });
});
