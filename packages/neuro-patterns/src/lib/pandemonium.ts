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
  /** Given all bids, return the surviving subset (possibly with modified strengths). */
  select(bids: Bid<O>[]): Bid<O>[];
}

/**
 * Full record of a single competition event.
 * Pure data — the Pandemonium does not consume this trace.
 * Downstream patterns (Observer, Narrative Self, Dial) may.
 */
export interface CompetitionTrace<O> {
  /** All demon bids before inhibition (striatal activation field). */
  rawBids: Bid<O>[];
  /** Bids that survived the inhibition strategy (post-pallidal release). */
  selected: Bid<O>[];
  /** Bids eliminated by inhibition. Empty for softmax (all survive). */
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
 * Strategy that keeps all bids but redistributes their strengths into a
 * probability distribution via the softmax function.
 *
 * @param temperature - Controls sharpness: lower values concentrate
 *   probability on the strongest bid; higher values flatten the distribution.
 */
export function softmax<O>(temperature: number): InhibitionStrategy<O> {
  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      if (bids.length === 0) return [];
      const scaled = bids.map((b) => b.strength / temperature);
      const maxScaled = Math.max(...scaled);
      const exps = scaled.map((s) => Math.exp(s - maxScaled));
      const sum = exps.reduce((a, b) => a + b, 0);
      return bids.map((bid, i) => ({
        output: bid.output,
        strength: exps[i] / sum,
      }));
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
    const selected = strategy.select(rawBids);
    const selectedOutputs = new Set(selected.map((b) => b.output));
    const suppressed = rawBids.filter((b) => !selectedOutputs.has(b.output));
    return { rawBids, selected, suppressed };
  }

  return {
    competeWithTrace,
    compete(input: I): Bid<O>[] {
      return competeWithTrace(input).selected;
    },
  };
}
