import type {
  RepertoireMember,
  Contribution,
  CrossCheckResult,
} from './adaptive-repertoire.js';
import {
  createRepertoire,
  weightedAverageCrossCheck,
  majorityCrossCheck,
  hebbianDiversity,
  createHomeostaticRegulator,
  memberAsDemon,
  repertoireAsDemons,
} from './adaptive-repertoire.js';
import { acetylcholineToLearningRate } from './neuromodulatory-dial.js';
import { createPandemonium, winnerTakeAll } from './pandemonium.js';

/** Helper: create a simple numeric member with fixed output and weight. */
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
  describe('tracer bullet: end-to-end crossCheck', () => {
    it('combines multiple members into a single weighted output', () => {
      const repertoire = createRepertoire({
        members: [
          fixedMember('a', 10, 1),
          fixedMember('b', 20, 1),
          fixedMember('c', 30, 1),
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      const result: CrossCheckResult<number> = repertoire.crossCheck(0);

      // Equal weights → simple average: (10+20+30)/3 = 20
      expect(result.output).toBeCloseTo(20);
      expect(result.contributors).toBe(3);
      expect(result.disagreement).toBeGreaterThan(0);
    });

    it('weights bias the aggregate toward high-weight members', () => {
      const repertoire = createRepertoire({
        members: [fixedMember('strong', 100, 9), fixedMember('weak', 0, 1)],
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(0);

      // (100*9 + 0*1) / (9+1) = 90
      expect(result.output).toBeCloseTo(90);
      expect(result.contributors).toBe(2);
    });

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

  describe('majority vote aggregation', () => {
    /** Helper: create a categorical member. */
    function categoricalMember(
      id: string,
      output: string,
      weight: number,
    ): RepertoireMember<string, string> {
      return {
        id,
        contribute(): Contribution<string> {
          return { output, weight, memberId: id };
        },
      };
    }

    it('selects the category with the most weighted votes', () => {
      const repertoire = createRepertoire({
        members: [
          categoricalMember('a', 'cat', 1),
          categoricalMember('b', 'cat', 1),
          categoricalMember('c', 'dog', 1),
        ],
        aggregator: majorityCrossCheck<string>(),
      });

      const result = repertoire.crossCheck('input');
      expect(result.output).toBe('cat');
      expect(result.contributors).toBe(3);
      // disagreement: 1 - 2/3 = 0.333...
      expect(result.disagreement).toBeCloseTo(1 / 3);
    });

    it('weights influence the vote', () => {
      const repertoire = createRepertoire({
        members: [
          categoricalMember('a', 'cat', 1),
          categoricalMember('b', 'dog', 5),
        ],
        aggregator: majorityCrossCheck<string>(),
      });

      const result = repertoire.crossCheck('input');
      // dog has weight 5 vs cat's weight 1
      expect(result.output).toBe('dog');
    });

    it('full consensus yields zero disagreement', () => {
      const repertoire = createRepertoire({
        members: [
          categoricalMember('a', 'yes', 1),
          categoricalMember('b', 'yes', 1),
        ],
        aggregator: majorityCrossCheck<string>(),
      });

      const result = repertoire.crossCheck('input');
      expect(result.disagreement).toBe(0);
    });
  });

  describe('Hebbian diversity strategy', () => {
    /** Numeric coactivation: 1 when identical, -1 when maximally different. */
    const numericCoactivation = (output: number, input: number): number =>
      1 - Math.abs(output - input) / 50;

    it('potentiates members whose output co-activates with input', () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.1,
        depressionRate: 0.1,
        coactivation: numericCoactivation,
      });

      const contributions = [
        { output: 10, weight: 0.5, memberId: 'close' },
        { output: 50, weight: 0.5, memberId: 'far' },
      ];

      // Input is 10: 'close' co-activates at 1, 'far' at 0.2
      const updated = diversity.update(10, contributions);
      const closeWeight = updated.find((c) => c.memberId === 'close')!.weight;
      const farWeight = updated.find((c) => c.memberId === 'far')!.weight;

      expect(closeWeight).toBeCloseTo(0.5 + 0.1 * (1 - 0.5));
      expect(farWeight).toBeCloseTo(0.5 + 0.1 * (0.2 - 0.5));
    });

    it('depresses members whose output anti-correlates with input', () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.1,
        depressionRate: 0.1,
        coactivation: numericCoactivation,
      });

      const contributions = [
        { output: 80, weight: 1, memberId: 'anticorrelated' },
      ];

      // Input is 10, output is 80 → coactivation = 1 - 70/50 = -0.4
      const updated = diversity.update(10, contributions);
      expect(updated[0].weight).toBeLessThan(1);
    });

    it('repeated exposure differentiates weights', () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.1,
        depressionRate: 0.1,
        coactivation: numericCoactivation,
      });

      let contributions = [
        { output: 10, weight: 1, memberId: 'matched' },
        { output: 40, weight: 1, memberId: 'mismatched' },
      ];

      // Repeated exposure to input=10
      for (let i = 0; i < 20; i++) {
        contributions = diversity.update(10, contributions);
      }

      const matched = contributions.find((c) => c.memberId === 'matched')!;
      const mismatched = contributions.find(
        (c) => c.memberId === 'mismatched',
      )!;

      // Matched member should have significantly higher weight
      expect(matched.weight).toBeGreaterThan(mismatched.weight * 2);
    });

    it("a member's own weight is the LTP/LTD crossover", () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.2,
        depressionRate: 0.05,
        coactivation: numericCoactivation,
      });

      // Same co-activation (output 20, input 10 → 0.8) on both sides of it
      const updated = diversity.update(10, [
        { output: 20, weight: 0.5, memberId: 'below' },
        { output: 20, weight: 1.2, memberId: 'above' },
        { output: 20, weight: 0.8, memberId: 'at' },
      ]);

      expect(updated[0].weight).toBeCloseTo(0.5 + 0.2 * (0.8 - 0.5));
      expect(updated[1].weight).toBeCloseTo(1.2 + 0.05 * (0.8 - 1.2));
      expect(updated[2].weight).toBeCloseTo(0.8);
    });

    it('bounds growth under sustained co-activation without a regulator', () => {
      const diversity = hebbianDiversity<number>({
        potentiationRate: 0.1,
        depressionRate: 0.1,
        coactivation: numericCoactivation,
      });

      const expose = (cycles: number): number[] => {
        let contributions: Contribution<number>[] = [
          { output: 10, weight: 0.2, memberId: 'matched' },
          { output: 35, weight: 3, memberId: 'mismatched' },
        ];
        for (let i = 0; i < cycles; i++) {
          contributions = diversity.update(10, contributions);
        }
        return contributions.map((c) => c.weight);
      };

      // Each weight settles at the member's co-activation: 1 and 0.5
      const settled = expose(500);
      expect(settled[0]).toBeCloseTo(1);
      expect(settled[1]).toBeCloseTo(0.5);
      expect(expose(1000)[0]).toBeCloseTo(settled[0]);
    });
  });

  describe('sustained input keeps co-active members plural', () => {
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
    const weightsAfter = (
      repertoire: ReturnType<typeof createRepertoire<number, number>>,
      cycles: number,
    ): number[] => {
      for (let cycle = 0; cycle < cycles; cycle++) repertoire.crossCheck(1);
      return Object.keys(outputs).map((id) => repertoire.weights.get(id) ?? -1);
    };

    it('without a regulator: agreeing members settle at their co-activation, opposing members at 0', () => {
      const repertoire = createRepertoire({
        members: population(),
        diversity: hebbian(),
        aggregator: weightedAverageCrossCheck(),
      });

      const [a, b, c, d, e] = weightsAfter(repertoire, 500);

      expect(a).toBeCloseTo(1);
      expect(b).toBeCloseTo(0.8);
      expect(c).toBeCloseTo(0.6);
      expect(d).toBe(0);
      expect(e).toBe(0);
      expect(repertoire.crossCheck(1).contributors).toBe(3);
    });

    it('with a regulator: agreeing members share the budget in proportion to co-activation', () => {
      const repertoire = createRepertoire({
        members: population(),
        diversity: hebbian(),
        regulator: createHomeostaticRegulator<number>({
          totalWeightBudget: 2.5,
          minimumWeight: 0.01,
          decayRate: 0.99,
        }),
        aggregator: weightedAverageCrossCheck(),
      });

      const [a, b, c, d, e] = weightsAfter(repertoire, 500);

      // Budget 2.5 split 1 : 0.8 : 0.6
      expect(a).toBeCloseTo(2.5 / 2.4);
      expect(b).toBeCloseTo((2.5 * 0.8) / 2.4);
      expect(c).toBeCloseTo((2.5 * 0.6) / 2.4);
      expect(d).toBe(0);
      expect(e).toBe(0);
      expect(repertoire.crossCheck(1).contributors).toBe(3);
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

      // Inputs alternate in blocks of 5 between +1 and -1
      for (let cycle = 0; cycle < 100; cycle++) {
        repertoire.crossCheck(cycle % 10 < 5 ? 1 : -1);
      }
      expect(holders()).toEqual(['d', 'e']);

      for (let cycle = 0; cycle < 5; cycle++) repertoire.crossCheck(1);
      expect(holders()).toEqual(['a', 'b', 'c']);
    });
  });

  describe('homeostatic regulator', () => {
    it('normalizes weights to a fixed budget', () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 10,
        minimumWeight: 0,
        decayRate: 1, // no decay for this test
      });

      const contributions = [
        { output: 1, weight: 50, memberId: 'a' },
        { output: 2, weight: 50, memberId: 'b' },
      ];

      const regulated = regulator.regulate(contributions);
      const totalWeight = regulated.reduce((sum, c) => sum + c.weight, 0);

      expect(totalWeight).toBeCloseTo(10);
      // Proportions preserved: each should be 5
      expect(regulated[0].weight).toBeCloseTo(5);
      expect(regulated[1].weight).toBeCloseTo(5);
    });

    it('prunes members below minimum weight', () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 10,
        minimumWeight: 0.5,
        decayRate: 1,
      });

      const contributions = [
        { output: 1, weight: 9.9, memberId: 'strong' },
        { output: 2, weight: 0.1, memberId: 'weak' },
      ];

      const regulated = regulator.regulate(contributions);
      const weak = regulated.find((c) => c.memberId === 'weak')!;

      expect(weak.weight).toBe(0);
    });

    it('favors growing members over stagnant ones', () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 100,
        minimumWeight: 0,
        decayRate: 0.9,
      });

      // Cycle 1: establish baseline with equal weights
      const baseline = regulator.regulate([
        { output: 1, weight: 50, memberId: 'growing' },
        { output: 2, weight: 50, memberId: 'stagnant' },
      ]);

      // Cycle 2: 'growing' increased its weight; 'stagnant' did not
      const afterGrowth = regulator.regulate([
        { output: 1, weight: baseline[0].weight * 1.5, memberId: 'growing' },
        { output: 2, weight: baseline[1].weight, memberId: 'stagnant' },
      ]);

      const growing = afterGrowth.find((c) => c.memberId === 'growing')!;
      const stagnant = afterGrowth.find((c) => c.memberId === 'stagnant')!;
      expect(growing.weight).toBeGreaterThan(stagnant.weight);
    });

    it("a member's first cycle sets its baseline without decay", () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 10,
        minimumWeight: 0,
        decayRate: 0.5,
      });

      // Cycle 1: 'established' alone → normalized to the budget (10)
      regulator.regulate([{ output: 1, weight: 5, memberId: 'established' }]);

      // Cycle 2: 'established' rose above 10; 'newcomer' is seen for the
      // first time. Neither decays, so equal inputs stay equal.
      const regulated = regulator.regulate([
        { output: 1, weight: 20, memberId: 'established' },
        { output: 2, weight: 20, memberId: 'newcomer' },
      ]);

      expect(regulated[0].weight).toBeCloseTo(5);
      expect(regulated[1].weight).toBeCloseTo(5);
    });

    it('prevents runaway excitation through budget constraint', () => {
      const regulator = createHomeostaticRegulator<number>({
        totalWeightBudget: 10,
        minimumWeight: 0,
        decayRate: 1,
      });

      // Weights far exceed budget
      const contributions = [
        { output: 1, weight: 1000, memberId: 'a' },
        { output: 2, weight: 2000, memberId: 'b' },
        { output: 3, weight: 3000, memberId: 'c' },
      ];

      const regulated = regulator.regulate(contributions);
      const total = regulated.reduce((sum, c) => sum + c.weight, 0);
      expect(total).toBeCloseTo(10);
    });
  });

  describe('error cancellation property', () => {
    it('aggregate error is lower than any individual member error', () => {
      const trueValue = 50;
      // Members are "differently wrong" — errors in different directions
      const members: RepertoireMember<number, number>[] = [
        fixedMember('over1', trueValue + 12, 1), // overestimates
        fixedMember('under1', trueValue - 8, 1), // underestimates
        fixedMember('over2', trueValue + 5, 1), // slight over
        fixedMember('under2', trueValue - 3, 1), // slight under
        fixedMember('over3', trueValue + 7, 1), // moderate over
      ];

      const repertoire = createRepertoire({
        members,
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(0);
      const aggregateError = Math.abs(result.output - trueValue);

      // Each member's individual error
      const individualErrors = members.map((m) =>
        Math.abs(m.contribute(0).output - trueValue),
      );

      // Aggregate error should be less than the average individual error
      const avgIndividualError =
        individualErrors.reduce((a, b) => a + b, 0) / individualErrors.length;
      expect(aggregateError).toBeLessThan(avgIndividualError);
    });

    it('more diverse members produce better cancellation', () => {
      const trueValue = 50;

      // Correlated members (all overestimate)
      const correlated = createRepertoire({
        members: [
          fixedMember('a', trueValue + 10, 1),
          fixedMember('b', trueValue + 8, 1),
          fixedMember('c', trueValue + 12, 1),
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      // Diverse members (errors in different directions)
      const diverse = createRepertoire({
        members: [
          fixedMember('a', trueValue + 10, 1),
          fixedMember('b', trueValue - 8, 1),
          fixedMember('c', trueValue + 1, 1),
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      const correlatedError = Math.abs(
        correlated.crossCheck(0).output - trueValue,
      );
      const diverseError = Math.abs(diverse.crossCheck(0).output - trueValue);

      expect(diverseError).toBeLessThan(correlatedError);
    });
  });

  describe('full repertoire cycle with all components', () => {
    it('Hebbian + homeostasis biases output toward input-aligned members', () => {
      const repertoire = createRepertoire({
        members: [
          fixedMember('close', 12, 1), // close to input=10
          fixedMember('far', 45, 1), // far from input=10
        ],
        diversity: hebbianDiversity<number>({
          potentiationRate: 0.1,
          depressionRate: 0.1,
          coactivation: (output, input) => 1 - Math.abs(output - input) / 50,
        }),
        regulator: createHomeostaticRegulator<number>({
          totalWeightBudget: 2,
          minimumWeight: 0.01,
          decayRate: 0.95,
        }),
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(10);

      // Without Hebbian/homeostasis, equal weights would give naive midpoint:
      // (12 + 45) / 2 = 28.5
      // With the full pipeline, 'close' gets potentiated more, pulling
      // the output below the naive midpoint toward the close member
      expect(result.output).toBeLessThan(28.5);
      expect(result.contributors).toBe(2);
    });

    it('without diversity strategy, equal-weight members produce naive average', () => {
      const repertoire = createRepertoire({
        members: [fixedMember('close', 12, 1), fixedMember('far', 45, 1)],
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(10);
      // No diversity strategy → weights unchanged → simple average
      expect(result.output).toBeCloseTo(28.5);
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

    it('Hebbian learning compounds over successive cycles', () => {
      const repertoire = createRepertoire({
        members: pair(),
        diversity: hebbian(),
        aggregator: weightedAverageCrossCheck(),
      });

      const history: number[][] = [];
      const outputs: number[] = [];
      for (let cycle = 0; cycle < 3; cycle++) {
        outputs.push(repertoire.crossCheck(10).output);
        history.push([
          repertoire.weights.get('matched')!,
          repertoire.weights.get('mismatched')!,
        ]);
      }

      // Each cycle starts from the previous cycle's weights: the result
      // equals the Hebbian update applied three times in a row.
      const diversity = hebbian();
      let expected: Contribution<number>[] = [
        { output: 10, weight: 0.5, memberId: 'matched' },
        { output: 40, weight: 0.5, memberId: 'mismatched' },
      ];
      for (const [matched, mismatched] of history) {
        expected = diversity.update(10, expected);
        expect(matched).toBeCloseTo(expected[0].weight, 10);
        expect(mismatched).toBeCloseTo(expected[1].weight, 10);
      }

      // 'matched' keeps strengthening, 'mismatched' keeps weakening, and
      // the aggregate moves toward the matched member's output (10).
      expect(history[1][0]).toBeGreaterThan(history[0][0]);
      expect(history[2][0]).toBeGreaterThan(history[1][0]);
      expect(history[1][1]).toBeLessThan(history[0][1]);
      expect(history[2][1]).toBeLessThan(history[1][1]);
      expect(outputs[1]).toBeLessThan(outputs[0]);
      expect(outputs[2]).toBeLessThan(outputs[1]);
    });

    it('regulator decays only members the diversity strategy did not strengthen', () => {
      // Strengthens 'strengthened' by 20% each cycle, leaves 'idle' as is.
      const repertoire = createRepertoire<number, number>({
        members: [fixedMember('strengthened', 1, 1), fixedMember('idle', 2, 1)],
        diversity: {
          update: (_input, contributions) =>
            contributions.map((c) => ({
              ...c,
              weight: c.memberId === 'strengthened' ? c.weight * 1.2 : c.weight,
            })),
        },
        regulator: createHomeostaticRegulator<number>({
          totalWeightBudget: 10,
          minimumWeight: 0,
          decayRate: 0.5,
        }),
        aggregator: weightedAverageCrossCheck(),
      });
      const ratio = () =>
        repertoire.weights.get('strengthened')! /
        repertoire.weights.get('idle')!;

      // Cycle 1 is the baseline: no decay, only the 20% gain.
      repertoire.crossCheck(0);
      expect(ratio()).toBeCloseTo(1.2);

      // Cycle 2: 'strengthened' rose above its stored weight and keeps its
      // gain; 'idle' equals its stored weight and halves.
      repertoire.crossCheck(0);
      expect(ratio()).toBeCloseTo((1.2 * 1.2) / 0.5);

      const total = [...repertoire.weights.values()].reduce((a, b) => a + b, 0);
      expect(total).toBeCloseTo(10);
    });

    it('learning rate scales the weight change of the next cycle', () => {
      const changeAt = (learningRate: number): number => {
        const repertoire = createRepertoire({
          members: pair(),
          diversity: hebbian(),
          aggregator: weightedAverageCrossCheck(),
        });
        repertoire.setLearningRate(learningRate);
        repertoire.crossCheck(10);
        return repertoire.weights.get('matched')! - 0.5;
      };

      const full = changeAt(1);
      // Δ = potentiationRate * (coactivation - weight) = 0.1 * (1 - 0.5)
      expect(full).toBeCloseTo(0.05);
      expect(changeAt(0.25)).toBeCloseTo(full * 0.25);
      expect(changeAt(0)).toBe(0);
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
        // 'loud' starts with the higher weight but mismatches the input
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
      // Weights approach the co-activations: 0.4 for 'loud', 1 for 'matched'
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
