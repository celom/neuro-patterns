import type { Bid, Demon } from './pandemonium.js';

/** A {@link RepertoireMember}'s output and its weight. */
export interface Contribution<O> {
  output: O;
  /** Share in the aggregate. A {@link Repertoire} reads it once, as the member's initial weight. */
  weight: number;
  memberId: string;
}

/**
 * Cooperative counterpart of a {@link import('./pandemonium.js').Demon Demon}:
 * its output always enters the aggregate, scaled by its weight.
 */
export interface RepertoireMember<I, O> {
  /** Unique in the repertoire; equals its contributions' `memberId`. */
  readonly id: string;
  contribute(input: I): Contribution<O>;
}

/** Aggregate of one cross-check. */
export interface CrossCheckResult<O> {
  output: O;
  /** 0 at consensus; grows as members differ. Scale depends on the aggregator. */
  disagreement: number;
  /** Members with weight > 0. */
  contributors: number;
}

/**
 * Combines contributions into one result. Combining counterpart of
 * {@link import('./pandemonium.js').InhibitionStrategy InhibitionStrategy}.
 */
export interface CrossCheckAggregator<O> {
  aggregate(contributions: Contribution<O>[]): CrossCheckResult<O>;
}

/** Revises member weights each cycle. The {@link Repertoire} stores the result, so updates compound. */
export interface DiversityStrategy<I, O> {
  /** Return the contributions with revised weights. */
  update(input: I, contributions: Contribution<O>[]): Contribution<O>[];
}

/** Configuration for {@link hebbianDiversity}. */
export interface HebbianConfig<O> {
  /** Rate (LTP) when co-activation exceeds the weight. Range (0, 1]. */
  potentiationRate: number;
  /** Rate (LTD) when co-activation is at or below the weight. Range (0, 1]. */
  depressionRate: number;
  /** Target weight for a member: positive when its output co-activates with the input, negative when anti-correlated. */
  coactivation: (output: O, input: O) => number;
}

/**
 * Move each weight toward its co-activation:
 * `weight += rate * (coactivation - weight)`, floored at 0.
 * Under sustained input, weights converge to co-activation and
 * anti-correlated members decay to 0.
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

/** Holds member weights to a budget, decays stalled weights, and prunes small ones. */
export interface HomeostaticRegulator<O> {
  /** Return the contributions with regulated weights. */
  regulate(contributions: Contribution<O>[]): Contribution<O>[];
}

/** Configuration for {@link createHomeostaticRegulator}. */
export interface HomeostaticConfig {
  /** Sum the weights are rescaled to. */
  totalWeightBudget: number;
  /** Weights below this after rescaling become 0. A diversity strategy can raise them again. */
  minimumWeight: number;
  /** Factor applied to weights that did not rise since the previous call. Range (0, 1]. */
  decayRate: number;
}

/**
 * Create a {@link HomeostaticRegulator} that remembers each member's last
 * returned weight. Each `regulate`, in order:
 *
 * 1. Multiplies by `decayRate` each weight not above the member's last
 *    returned weight. A member's first call skips decay.
 * 2. Rescales all weights to sum to `totalWeightBudget`, preserving
 *    ratios. Skipped when the sum is 0.
 * 3. Sets weights below `minimumWeight` to 0.
 *
 * Step 1 assumes the caller feeds the returned weights into the next
 * call, as {@link Repertoire} does. Empty input returns `[]`.
 */
export function createHomeostaticRegulator<O>(
  config: HomeostaticConfig,
): HomeostaticRegulator<O> {
  const previousWeights = new Map<string, number>();

  return {
    regulate(contributions: Contribution<O>[]): Contribution<O>[] {
      if (contributions.length === 0) return [];

      let regulated = contributions.map((c) => {
        const prev = previousWeights.get(c.memberId);
        const decayed =
          prev !== undefined && c.weight <= prev
            ? c.weight * config.decayRate
            : c.weight;
        return { ...c, weight: decayed };
      });

      const total = regulated.reduce((sum, c) => sum + c.weight, 0);
      if (total > 0) {
        const scale = config.totalWeightBudget / total;
        regulated = regulated.map((c) => ({
          ...c,
          weight: c.weight * scale,
        }));
      }

      regulated = regulated.map((c) => ({
        ...c,
        weight: c.weight < config.minimumWeight ? 0 : c.weight,
      }));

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
 * Aggregates every member's output and trains member weights across
 * cycles. Combining counterpart of
 * {@link import('./pandemonium.js').Pandemonium Pandemonium}.
 */
export interface Repertoire<I, O> {
  readonly members: readonly RepertoireMember<I, O>[];
  /** Keyed by member id. An entry starts at the member's contributed weight on its first cycle. */
  readonly weights: ReadonlyMap<string, number>;
  /**
   * Fraction of the diversity strategy's weight change applied: 1 in
   * full, 0 none. The regulator is unaffected. Default 1.
   */
  readonly learningRate: number;
  /**
   * Applies from the next `crossCheck`. Callable unbound, as the `setLR` of
   * {@link import('./neuromodulatory-dial.js').acetylcholineToLearningRate acetylcholineToLearningRate}.
   */
  readonly setLearningRate: (lr: number) => void;
  /**
   * Collect contributions at the stored weights, revise the weights via
   * the diversity strategy then the regulator, store them, and return
   * the aggregate.
   */
  crossCheck(input: I): CrossCheckResult<O>;
}

/** Create a {@link Repertoire}. Without `diversity` or `regulator`, weights keep their initial values. */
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

/** Wrap a member as a {@link Demon} bidding with its contributed weight. */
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
 * Wrap each member as a {@link Demon} bidding with its repertoire weight
 * at `evaluate` time, or its contributed weight before its first cycle.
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
 * Return the output with the highest total weight, comparing outputs as
 * `Map` keys; a tie goes to the first seen. `disagreement` is 1 minus
 * the winner's weight share. Ignores weights ≤ 0; with none left,
 * `output` is `undefined`.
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
 * Return the weighted mean; `disagreement` is the weighted variance.
 * Ignores weights ≤ 0; with none left, `output` is 0.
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
