import type { Bid, Demon } from './pandemonium.js';

/** The output of a {@link RepertoireMember} together with its population weight. */
export interface Contribution<O> {
  /** The member's proposed output for the given input. */
  output: O;
  /** Population coupling weight — how strongly this member participates in the aggregate. */
  weight: number;
  /** Identifies which member produced this contribution. */
  memberId: string;
}

/**
 * A single element in the repertoire population. Unlike a Pandemonium
 * {@link import('./pandemonium.js').Demon Demon} that competes to be the sole winner,
 * a RepertoireMember cooperates — its output is always included in the
 * aggregate, with its weight determining how much it contributes.
 *
 * @typeParam I - Input type the member consumes.
 * @typeParam O - Output type the member produces.
 */
export interface RepertoireMember<I, O> {
  /** Unique identifier for this member. */
  readonly id: string;
  /** Evaluate input and produce a weighted contribution. */
  contribute(input: I): Contribution<O>;
}

/** The result of cross-checking all repertoire members' contributions. */
export interface CrossCheckResult<O> {
  /** The aggregated output. */
  output: O;
  /** Measure of inter-member disagreement. Higher = less consensus. */
  disagreement: number;
  /** Number of members that contributed (weight > 0). */
  contributors: number;
}

/**
 * Combines contributions from all repertoire members into a single
 * aggregate output. The aggregation is the mechanism by which
 * uncorrelated errors cancel — the core error-correcting property.
 *
 * Dual of {@link import('./pandemonium.js').InhibitionStrategy InhibitionStrategy}:
 * where inhibition selects, aggregation combines.
 */
export interface CrossCheckAggregator<O> {
  /** Aggregate weighted contributions into a cross-checked result. */
  aggregate(contributions: Contribution<O>[]): CrossCheckResult<O>;
}

/**
 * Manages the weight evolution of repertoire members over time.
 * Different strategies produce qualitatively different diversity
 * dynamics, analogous to InhibitionStrategy in Pandemonium.
 *
 * This interface has no Pandemonium counterpart — a deep structural
 * asymmetry. Competition naturally maintains diversity (losers
 * differentiate or die); cooperation requires active diversity
 * maintenance to prevent groupthink collapse.
 */
export interface DiversityStrategy<I, O> {
  /**
   * Update member weights given the current contributions and the
   * input that produced them. Returns contributions with revised weights.
   */
  update(input: I, contributions: Contribution<O>[]): Contribution<O>[];
}

/**
 * Configuration for {@link hebbianDiversity}.
 * Maps to BCM rule parameters in biological synaptic plasticity.
 */
export interface HebbianConfig<O> {
  /** Learning rate for weight increases (LTP rate). Range: (0, 1]. */
  potentiationRate: number;
  /** Learning rate for weight decreases (LTD rate). Range: (0, 1]. */
  depressionRate: number;
  /**
   * Measures co-activation between a member's output and the input.
   * Returns a value where positive indicates co-activation (potentiate)
   * and negative indicates anti-correlation (depress).
   *
   * This is the pattern's core substrate-independence abstraction:
   * it externalizes the coincidence detection that, in biology,
   * is performed by NMDA receptors.
   */
  coactivation: (output: O, input: O) => number;
}

/**
 * Create a Hebbian diversity strategy based on the BCM learning rule.
 *
 * Co-activation between a member's output and the input drives weight
 * changes: positive co-activation strengthens the connection (LTP),
 * negative co-activation weakens it (LTD). A sliding threshold
 * (the mean weight across the population) determines the crossover
 * point, preventing runaway excitation.
 *
 * Brain mapping: BCM rule (Bienenstock, Cooper & Munro 1982),
 * formalized Hebbian plasticity with sliding threshold.
 */
export function hebbianDiversity<O>(
  config: HebbianConfig<O>
): DiversityStrategy<O, O> {
  return {
    update(input: O, contributions: Contribution<O>[]): Contribution<O>[] {
      if (contributions.length === 0) return [];

      // Sliding threshold: mean weight across population (BCM theta)
      const meanWeight =
        contributions.reduce((sum, c) => sum + c.weight, 0) /
        contributions.length;

      return contributions.map((c) => {
        const correlation = config.coactivation(c.output, input);

        let delta: number;
        if (correlation > 0) {
          // LTP: strengthen proportional to co-activation, modulated by distance from mean
          delta =
            config.potentiationRate * correlation * (c.weight - meanWeight + 1);
        } else {
          // LTD: weaken proportional to anti-correlation
          delta = config.depressionRate * correlation;
        }

        const newWeight = Math.max(0, c.weight + delta);
        return { output: c.output, weight: newWeight, memberId: c.memberId };
      });
    },
  };
}

/**
 * Enforces homeostatic constraints on repertoire member weights,
 * preventing the three failure modes of unconstrained Hebbian
 * learning: runaway excitation, diversity collapse, and dead weight
 * accumulation.
 */
export interface HomeostaticRegulator<O> {
  /** Regulate the population's weights. Returns contributions with adjusted weights. */
  regulate(contributions: Contribution<O>[]): Contribution<O>[];
}

/** Configuration for {@link createHomeostaticRegulator}. */
export interface HomeostaticConfig {
  /**
   * Target total weight budget across the population.
   * Competitive normalization rescales all weights so they sum to
   * this value. Maps to divisive normalization (Carandini & Heeger 2012).
   */
  totalWeightBudget: number;
  /**
   * Minimum weight for any member. Members falling below this
   * threshold are pruned (weight set to 0). Maps to complement-mediated
   * synapse elimination (Schafer et al. 2012).
   */
  minimumWeight: number;
  /**
   * Multiplicative decay factor applied each cycle to weights that
   * were not strengthened. Range: (0, 1]. Maps to synaptic scaling
   * (Turrigiano 2008).
   */
  decayRate: number;
}

/**
 * Create a homeostatic regulator applying three biological constraint
 * mechanisms in sequence:
 *
 * 1. **Synaptic scaling** (Turrigiano 2008): Multiplicative decay of
 *    weights that did not increase since the last cycle.
 * 2. **Competitive normalization** (Carandini & Heeger 2012): Divisive
 *    normalization rescaling all weights to sum to totalWeightBudget.
 * 3. **Inactive pruning** (Schafer et al. 2012): Members whose weight
 *    falls below minimumWeight are zeroed out.
 */
export function createHomeostaticRegulator<O>(
  config: HomeostaticConfig
): HomeostaticRegulator<O> {
  const previousWeights = new Map<string, number>();

  return {
    regulate(contributions: Contribution<O>[]): Contribution<O>[] {
      if (contributions.length === 0) return [];

      // 1. Synaptic scaling: decay weights that did not increase
      let regulated = contributions.map((c) => {
        const prev = previousWeights.get(c.memberId) ?? c.weight;
        const decayed =
          c.weight <= prev ? c.weight * config.decayRate : c.weight;
        return { ...c, weight: decayed };
      });

      // 2. Competitive normalization: rescale to budget
      const total = regulated.reduce((sum, c) => sum + c.weight, 0);
      if (total > 0) {
        const scale = config.totalWeightBudget / total;
        regulated = regulated.map((c) => ({
          ...c,
          weight: c.weight * scale,
        }));
      }

      // 3. Inactive pruning: zero out sub-threshold members
      regulated = regulated.map((c) => ({
        ...c,
        weight: c.weight < config.minimumWeight ? 0 : c.weight,
      }));

      // Update previous weights for next cycle
      for (const c of regulated) {
        previousWeights.set(c.memberId, c.weight);
      }

      return regulated;
    },
  };
}

/** Configuration for the {@link createRepertoire} factory. */
export interface RepertoireConfig<I, O> {
  members: RepertoireMember<I, O>[];
  aggregator: CrossCheckAggregator<O>;
  diversity?: DiversityStrategy<I, O>;
  regulator?: HomeostaticRegulator<O>;
}

/**
 * Orchestrates cooperative population coding: runs every member,
 * optionally applies a diversity strategy to update weights, and
 * aggregates contributions through cross-checking.
 *
 * Dual of {@link import('./pandemonium.js').Pandemonium Pandemonium}:
 * where Pandemonium runs members and selects winners through
 * inhibition, Repertoire runs members and combines all outputs
 * through aggregation.
 */
export interface Repertoire<I, O> {
  /** All current members of the repertoire. */
  readonly members: readonly RepertoireMember<I, O>[];
  /**
   * Run one cycle: collect contributions from all members, update
   * weights via diversity strategy (if present), and aggregate.
   */
  crossCheck(input: I): CrossCheckResult<O>;
}

/**
 * Create a {@link Repertoire} that wires together members, an optional
 * diversity strategy, and a cross-check aggregator.
 */
export function createRepertoire<I, O>(
  config: RepertoireConfig<I, O>
): Repertoire<I, O> {
  return {
    get members() {
      return config.members;
    },

    crossCheck(input: I): CrossCheckResult<O> {
      let contributions = config.members.map((m) => m.contribute(input));

      if (config.diversity) {
        contributions = config.diversity.update(input, contributions);
      }

      if (config.regulator) {
        contributions = config.regulator.regulate(contributions);
      }

      return config.aggregator.aggregate(contributions);
    },
  };
}

/**
 * Bridge: convert a cooperative {@link RepertoireMember} into a
 * competitive {@link Demon}. The member's contribution weight becomes
 * the bid strength.
 *
 * This is the "nursery" composition: the Repertoire maintains and
 * trains a diverse population through Hebbian self-organization.
 * When macro-level competition is needed, members graduate into
 * a Pandemonium where they compete through inhibition.
 */
export function memberAsDemon<I, O>(
  member: RepertoireMember<I, O>
): Demon<I, O> {
  return {
    evaluate(input: I): Bid<O> {
      const contribution = member.contribute(input);
      return { output: contribution.output, strength: contribution.weight };
    },
  };
}

/**
 * Majority-vote aggregator for categorical repertoires.
 *
 * Each member votes for its output category, weighted by its coupling
 * coefficient. The category with the highest total weight wins.
 * Disagreement is 1 minus the winner's weight fraction — zero when
 * unanimous, approaching 1 when evenly split.
 *
 * Maps to Condorcet's jury theorem (1785): if each member is
 * independently better than chance, majority vote correctness
 * approaches 1 as the population grows.
 */
export function majorityCrossCheck<O>(): CrossCheckAggregator<O> {
  return {
    aggregate(contributions: Contribution<O>[]): CrossCheckResult<O> {
      const active = contributions.filter((c) => c.weight > 0);
      if (active.length === 0) {
        return { output: undefined as O, disagreement: 0, contributors: 0 };
      }

      const votes = new Map<O, number>();
      let totalWeight = 0;
      for (const c of active) {
        votes.set(c.output, (votes.get(c.output) ?? 0) + c.weight);
        totalWeight += c.weight;
      }

      let bestOutput = active[0].output;
      let bestWeight = 0;
      for (const [output, weight] of votes) {
        if (weight > bestWeight) {
          bestOutput = output;
          bestWeight = weight;
        }
      }

      return {
        output: bestOutput,
        disagreement: 1 - bestWeight / totalWeight,
        contributors: active.length,
      };
    },
  };
}

/**
 * Weighted-average aggregator for numeric repertoires.
 *
 * Each member's output is weighted by its coupling coefficient, and
 * the aggregate is the normalized weighted sum. Disagreement is the
 * weighted variance — how much members' outputs differ from the mean.
 *
 * Maps to optimal linear decoding of population codes
 * (Pouget, Dayan & Zemel 2000).
 */
export function weightedAverageCrossCheck(): CrossCheckAggregator<number> {
  return {
    aggregate(contributions: Contribution<number>[]): CrossCheckResult<number> {
      const active = contributions.filter((c) => c.weight > 0);
      if (active.length === 0) {
        return { output: 0, disagreement: 0, contributors: 0 };
      }

      const totalWeight = active.reduce((sum, c) => sum + c.weight, 0);
      const weightedMean =
        active.reduce((sum, c) => sum + c.output * c.weight, 0) / totalWeight;

      // Weighted variance as disagreement measure
      const weightedVariance =
        active.reduce(
          (sum, c) => sum + c.weight * (c.output - weightedMean) ** 2,
          0
        ) / totalWeight;

      return {
        output: weightedMean,
        disagreement: weightedVariance,
        contributors: active.length,
      };
    },
  };
}
