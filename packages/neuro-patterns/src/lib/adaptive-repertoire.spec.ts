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
  ADAPTIVE_REPERTOIRE,
} from './adaptive-repertoire.js';
import { createPandemonium, winnerTakeAll } from './pandemonium.js';

/** Helper: create a simple numeric member with fixed output and weight. */
function fixedMember(
  id: string,
  output: number,
  weight: number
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
        members: [
          fixedMember('strong', 100, 9),
          fixedMember('weak', 0, 1),
        ],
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
        members: [
          fixedMember('active', 50, 1),
          fixedMember('pruned', 999, 0),
        ],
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
      weight: number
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
        { output: 10, weight: 1, memberId: 'close' },
        { output: 50, weight: 1, memberId: 'far' },
      ];

      // Input is 10 — 'close' should be potentiated more than 'far'
      const updated = diversity.update(10, contributions);
      const closeWeight = updated.find((c) => c.memberId === 'close')!.weight;
      const farWeight = updated.find((c) => c.memberId === 'far')!.weight;

      expect(closeWeight).toBeGreaterThan(1);
      expect(closeWeight).toBeGreaterThan(farWeight);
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
        (c) => c.memberId === 'mismatched'
      )!;

      // Matched member should have significantly higher weight
      expect(matched.weight).toBeGreaterThan(mismatched.weight * 2);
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
        Math.abs(m.contribute(0).output - trueValue)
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
        correlated.crossCheck(0).output - trueValue
      );
      const diverseError = Math.abs(
        diverse.crossCheck(0).output - trueValue
      );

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
        members: [
          fixedMember('close', 12, 1),
          fixedMember('far', 45, 1),
        ],
        aggregator: weightedAverageCrossCheck(),
      });

      const result = repertoire.crossCheck(10);
      // No diversity strategy → weights unchanged → simple average
      expect(result.output).toBeCloseTo(28.5);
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

  describe('pattern descriptor', () => {
    it('has all required NeuralPattern fields', () => {
      expect(ADAPTIVE_REPERTOIRE.name).toBe('Adaptive Repertoire');
      expect(ADAPTIVE_REPERTOIRE.intent).toBeTruthy();
      expect(ADAPTIVE_REPERTOIRE.motivation).toBeTruthy();
      expect(Object.keys(ADAPTIVE_REPERTOIRE.participants).length).toBeGreaterThanOrEqual(5);
      expect(ADAPTIVE_REPERTOIRE.collaborations.length).toBeGreaterThanOrEqual(3);
      expect(ADAPTIVE_REPERTOIRE.consequences.benefits.length).toBeGreaterThanOrEqual(3);
      expect(ADAPTIVE_REPERTOIRE.consequences.liabilities.length).toBeGreaterThanOrEqual(3);
      expect(ADAPTIVE_REPERTOIRE.knownUses.length).toBeGreaterThanOrEqual(4);
    });

    it('references all existing patterns in relatedPatterns', () => {
      const existingPatterns = [
        'Pandemonium Engine',
        'Global Workspace Broadcast',
        'Predictive Loop',
        'Memory Consolidation Loop',
        'Heterophenomenological Observer',
      ];

      for (const pattern of existingPatterns) {
        expect(ADAPTIVE_REPERTOIRE.relatedPatterns).toContain(pattern);
      }
    });

    it('names all load-bearing participants', () => {
      const participants = ADAPTIVE_REPERTOIRE.participants;

      expect(participants.contribution.name).toBeTruthy();
      expect(participants.contribution.role).toBeTruthy();
      expect(participants.repertoireMember.name).toBeTruthy();
      expect(participants.repertoireMember.role).toBeTruthy();
      expect(participants.crossCheckAggregator.name).toBeTruthy();
      expect(participants.crossCheckAggregator.role).toBeTruthy();
      expect(participants.diversityStrategy.name).toBeTruthy();
      expect(participants.diversityStrategy.role).toBeTruthy();
      expect(participants.repertoire.name).toBeTruthy();
      expect(participants.repertoire.role).toBeTruthy();
    });
  });
});
