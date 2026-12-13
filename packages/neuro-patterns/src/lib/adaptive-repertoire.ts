import type { Bid, Demon } from './pandemonium.js';

/** The output of a {@link RepertoireMember} together with its population weight. */
export interface Contribution<O> {
  /** The member's proposed output for the given input. */
  output: O;
  /**
   * Population coupling weight — how strongly this member participates in the aggregate.
   * A {@link Repertoire} reads a member's own value once, as the member's initial weight.
   */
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
 * Revises the weights of repertoire members each cycle. The
 * {@link Repertoire} stores the revised weights, so successive
 * updates compound. Different strategies produce qualitatively
 * different diversity dynamics, analogous to InhibitionStrategy in
 * Pandemonium.
 */
export interface DiversityStrategy<I, O> {
  /**
   * Update member weights given the current contributions and the
   * input that produced them. Returns contributions with revised weights.
   */
  update(input: I, contributions: Contribution<O>[]): Contribution<O>[];
}

/** Configuration for {@link hebbianDiversity}. */
export interface HebbianConfig<O> {
  /** Learning rate for weight increases (LTP rate). Range: (0, 1]. */
  potentiationRate: number;
  /** Learning rate for weight decreases (LTD rate). Range: (0, 1]. */
  depressionRate: number;
  /**
   * Measures co-activation between a member's output and the input.
   * Positive values indicate co-activation, negative values
   * anti-correlation.
   *
   * This is the pattern's core substrate-independence abstraction:
   * it externalizes the coincidence detection that, in biology,
   * is performed by NMDA receptors.
   */
  coactivation: (output: O, input: O) => number;
}

/**
 * Create a Hebbian diversity strategy with weight decay.
 *
 * Each cycle moves a member's weight toward its co-activation with
 * the input: `weight += rate * (coactivation - weight)`, floored at 0.
 * The member's own weight is the LTP/LTD crossover: co-activation
 * above it strengthens the member at `potentiationRate`,
 * co-activation below it weakens the member at `depressionRate`.
 *
 * Under sustained input each weight converges to the member's
 * co-activation. Weights stay bounded by the co-activation range,
 * co-active members coexist ranked by co-activation, and
 * anti-correlated members decay to 0.
 *
 * Brain mapping: Hebbian LTP/LTD with a sliding modification
 * threshold, after the BCM rule (Bienenstock, Cooper & Munro 1982).
 * The threshold here is linear in the member's co-activation history;
 * BCM's is quadratic in postsynaptic activity.
 */
export function hebbianDiversity<O>(
  config: HebbianConfig<O>,
): DiversityStrategy<O, O> {
  return {
    update(input: O, contributions: Contribution<O>[]): Contribution<O>[] {
      return contributions.map((c) => {
        const gap = config.coactivation(c.output, input) - c.weight;
        const rate = gap > 0 ? config.potentiationRate : config.depressionRate;
        return {
          output: c.output,
          weight: Math.max(0, c.weight + rate * gap),
          memberId: c.memberId,
        };
      });
    },
  };
}

/**
 * Enforces homeostatic constraints on repertoire member weights: a
 * fixed total weight budget, decay of weights that stopped rising,
 * and pruning of sub-threshold weights. Normalizing to the budget
 * preserves the ratios between member weights.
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
   * threshold are pruned (weight set to 0); a diversity strategy can
   * raise the weight again on a later cycle. Maps to
   * complement-mediated synapse elimination (Schafer et al. 2012).
   */
  minimumWeight: number;
  /**
   * Multiplicative decay factor applied each cycle to weights that
   * did not rise since the previous cycle. Range: (0, 1]. Maps to
   * synaptic scaling (Turrigiano 2008).
   */
  decayRate: number;
}

/**
 * Create a homeostatic regulator applying three biological constraint
 * mechanisms in sequence:
 *
 * 1. **Synaptic scaling** (Turrigiano 2008): Multiplicative decay of
 *    weights that did not rise above the weight this regulator
 *    returned for the member on the previous cycle. A member's first
 *    cycle sets its baseline without decay.
 * 2. **Competitive normalization** (Carandini & Heeger 2012): Divisive
 *    normalization rescaling all weights to sum to totalWeightBudget.
 * 3. **Inactive pruning** (Schafer et al. 2012): Members whose weight
 *    falls below minimumWeight are zeroed out.
 *
 * Step 1 assumes the caller feeds the returned weights into the next
 * cycle, as {@link Repertoire} does.
 */
export function createHomeostaticRegulator<O>(
  config: HomeostaticConfig,
): HomeostaticRegulator<O> {
  const previousWeights = new Map<string, number>();

  return {
    regulate(contributions: Contribution<O>[]): Contribution<O>[] {
      if (contributions.length === 0) return [];

      // 1. Synaptic scaling: decay weights that did not rise
      let regulated = contributions.map((c) => {
        const prev = previousWeights.get(c.memberId);
        const decayed =
          prev !== undefined && c.weight <= prev
            ? c.weight * config.decayRate
            : c.weight;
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
 * trains member weights across cycles through the diversity strategy
 * and regulator, and aggregates contributions through cross-checking.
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
   * Current weight of each member, keyed by member id. A member's
   * entry starts at its own contributed weight on its first cycle.
   */
  readonly weights: ReadonlyMap<string, number>;
  /**
   * Scales the weight change the diversity strategy produces each
   * cycle: 1 applies it in full, 0 freezes the weights. Starts at 1.
   */
  readonly learningRate: number;
  /**
   * Set {@link Repertoire.learningRate}. Callable unbound, so it can be
   * passed as the `setLR` argument of
   * {@link import('./neuromodulatory-dial.js').acetylcholineToLearningRate acetylcholineToLearningRate}.
   */
  readonly setLearningRate: (lr: number) => void;
  /**
   * Run one cycle: collect contributions from all members, apply the
   * stored weights, revise them via the diversity strategy and the
   * regulator (if present), store the result, and aggregate.
   */
  crossCheck(input: I): CrossCheckResult<O>;
}

/**
 * Create a {@link Repertoire} that wires together members, an optional
 * diversity strategy, an optional regulator, and a cross-check
 * aggregator.
 */
export function createRepertoire<I, O>(
  config: RepertoireConfig<I, O>,
): Repertoire<I, O> {
  const weights = new Map<string, number>();
  let learningRate = 1;

  return {
    get members() {
      return config.members;
    },

    get weights() {
      return weights;
    },

    get learningRate() {
      return learningRate;
    },

    setLearningRate(lr: number): void {
      learningRate = lr;
    },

    crossCheck(input: I): CrossCheckResult<O> {
      let contributions = config.members.map((m) => {
        const c = m.contribute(input);
        const weight = weights.get(c.memberId) ?? c.weight;
        weights.set(c.memberId, weight);
        return { ...c, weight };
      });

      if (config.diversity) {
        contributions = config.diversity
          .update(input, contributions)
          .map((c) => {
            const stored = weights.get(c.memberId) ?? c.weight;
            return {
              ...c,
              weight: stored + learningRate * (c.weight - stored),
            };
          });
      }

      if (config.regulator) {
        contributions = config.regulator.regulate(contributions);
      }

      for (const c of contributions) {
        weights.set(c.memberId, c.weight);
      }

      return config.aggregator.aggregate(contributions);
    },
  };
}

/**
 * Bridge: convert a cooperative {@link RepertoireMember} into a
 * competitive {@link Demon}. The member's own contributed weight
 * becomes the bid strength.
 */
export function memberAsDemon<I, O>(
  member: RepertoireMember<I, O>,
): Demon<I, O> {
  return {
    evaluate(input: I): Bid<O> {
      const contribution = member.contribute(input);
      return { output: contribution.output, strength: contribution.weight };
    },
  };
}

/**
 * Bridge: convert every member of a {@link Repertoire} into a
 * competitive {@link Demon} that bids with the member's output and
 * its current weight in the repertoire. A member the repertoire has
 * not yet cycled bids with its own contributed weight.
 *
 * This is the "nursery" composition: the Repertoire trains a
 * population through its diversity strategy. When macro-level
 * competition is needed, members graduate into a Pandemonium where
 * they compete through inhibition.
 */
export function repertoireAsDemons<I, O>(
  repertoire: Repertoire<I, O>,
): Demon<I, O>[] {
  return repertoire.members.map((member) => ({
    evaluate(input: I): Bid<O> {
      const contribution = member.contribute(input);
      return {
        output: contribution.output,
        strength:
          repertoire.weights.get(contribution.memberId) ?? contribution.weight,
      };
    },
  }));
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
          0,
        ) / totalWeight;

      return {
        output: weightedMean,
        disagreement: weightedVariance,
        contributors: active.length,
      };
    },
  };
}
