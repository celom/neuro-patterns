/** The output of a {@link Demon} together with a confidence score. */
export interface Bid<O> {
  /** The demon's proposed output for the given input. */
  output: O;
  /** Confidence / salience — used by the {@link InhibitionStrategy} to rank bids. */
  strength: number;
}

/**
 * An independent specialist that evaluates an input and produces a
 * scored {@link Bid}.
 *
 * @typeParam I - Input type the demon consumes.
 * @typeParam O - Output type the demon produces.
 */
export interface Demon<I, O> {
  /** Evaluate the input and return a bid with a strength score. */
  evaluate(input: I): Bid<O>;
}

/**
 * Resolves competition among bids — determines which bids survive
 * and may redistribute their strengths.
 */
export interface InhibitionStrategy<O> {
  /**
   * Return the surviving bids. Survivors are identified by reference:
   * return the objects received. `select` owns them and may assign
   * their `strength`; the {@link Pandemonium} passes copies of the raw bids.
   */
  select(bids: Bid<O>[]): Bid<O>[];
}

/** A softmax {@link InhibitionStrategy} with a runtime-adjustable temperature. */
export interface SoftmaxStrategy<O> extends InhibitionStrategy<O> {
  /** Current temperature. */
  readonly temperature: number;
  /**
   * Set the temperature. Takes effect on the next `select`.
   * Has the `setTemp` shape of `dopamineToPandemoniumTemperature`.
   */
  setTemperature: (t: number) => void;
}

/**
 * Full record of a single competition event.
 * Pure data — the Pandemonium does not consume this trace.
 * Downstream patterns (Observer, Narrative Self, Dial) may.
 */
export interface CompetitionTrace<O> {
  /** All demon bids before inhibition, in demon order (striatal activation field). */
  rawBids: Bid<O>[];
  /**
   * Bids that survived the inhibition strategy, with the strengths it
   * assigned (post-pallidal release).
   */
  selected: Bid<O>[];
  /**
   * The raw bids that did not survive, in demon order. With `selected`
   * it partitions `rawBids` by demon. Empty for softmax (all survive).
   */
  suppressed: Bid<O>[];
}

/**
 * Orchestrates parallel competition: runs every demon, collects their
 * bids, and applies an {@link InhibitionStrategy} to produce the final result.
 */
export interface Pandemonium<I, O> {
  /** Broadcast the input to all demons and return the bids that survive inhibition. */
  compete(input: I): Bid<O>[];
  /** Run a full competition and return the {@link CompetitionTrace} capturing every intermediate value. */
  competeWithTrace(input: I): CompetitionTrace<O>;
}

/**
 * Strategy that keeps only the single highest-strength bid.
 * Returns an empty array when given no bids.
 */
export function winnerTakeAll<O>(): InhibitionStrategy<O> {
  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      if (bids.length === 0) return [];
      let best = bids[0];
      for (let i = 1; i < bids.length; i++) {
        if (bids[i].strength > best.strength) {
          best = bids[i];
        }
      }
      return [best];
    },
  };
}

/**
 * Strategy that keeps the top `k` bids sorted by descending strength.
 * If fewer than `k` bids exist, all are returned.
 *
 * @param k - Maximum number of bids to keep.
 */
export function topK<O>(k: number): InhibitionStrategy<O> {
  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      return [...bids].sort((a, b) => b.strength - a.strength).slice(0, k);
    },
  };
}

/**
 * Strategy that keeps all bids and assigns them, in place, strengths
 * forming a probability distribution via the softmax function.
 *
 * @param temperature - Initial temperature. Controls sharpness: lower
 *   values concentrate probability on the strongest bid; higher values
 *   flatten the distribution.
 */
export function softmax<O>(temperature: number): SoftmaxStrategy<O> {
  let current = temperature;

  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      if (bids.length === 0) return [];
      const scaled = bids.map((b) => b.strength / current);
      const maxScaled = Math.max(...scaled);
      const exps = scaled.map((s) => Math.exp(s - maxScaled));
      const sum = exps.reduce((a, b) => a + b, 0);
      bids.forEach((bid, i) => {
        bid.strength = exps[i] / sum;
      });
      return bids;
    },

    get temperature() {
      return current;
    },

    setTemperature(t: number): void {
      current = t;
    },
  };
}

/**
 * Create a {@link Pandemonium} that runs the given demons in parallel
 * and resolves their bids with the provided strategy.
 *
 * @param demons - The competing specialists.
 * @param strategy - How bids are filtered or redistributed.
 */
export function createPandemonium<I, O>(
  demons: Demon<I, O>[],
  strategy: InhibitionStrategy<O>
): Pandemonium<I, O> {
  function competeWithTrace(input: I): CompetitionTrace<O> {
    const rawBids = demons.map((d) => d.evaluate(input));
    const candidates = rawBids.map((b) => ({ ...b }));
    const selected = strategy.select(candidates);
    const survivors = new Set(selected);
    const suppressed = rawBids.filter((_, i) => !survivors.has(candidates[i]));
    return { rawBids, selected, suppressed };
  }

  return {
    competeWithTrace,
    compete(input: I): Bid<O>[] {
      return competeWithTrace(input).selected;
    },
  };
}
