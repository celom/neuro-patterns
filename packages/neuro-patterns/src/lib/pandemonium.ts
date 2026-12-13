/** A {@link Demon}'s output and its strength. */
export interface Bid<O> {
  output: O;
  strength: number;
}

/** Specialist that scores an input as a {@link Bid}. */
export interface Demon<I, O> {
  evaluate(input: I): Bid<O>;
}

/** Selects the surviving bids; may reassign their strengths. */
export interface InhibitionStrategy<O> {
  /**
   * Return the survivors as the objects received: the {@link Pandemonium}
   * matches them by reference. Passed copies, so `strength` may be assigned.
   */
  select(bids: Bid<O>[]): Bid<O>[];
}

/** Softmax {@link InhibitionStrategy} with an adjustable temperature. */
export interface SoftmaxStrategy<O> extends InhibitionStrategy<O> {
  readonly temperature: number;
  /** Applies from the next `select`. Fits `dopamineToPandemoniumTemperature`'s `setTemp`. */
  setTemperature: (t: number) => void;
}

/** Record of one competition, for downstream patterns. */
export interface CompetitionTrace<O> {
  /** Bids before inhibition, in demon order. */
  rawBids: Bid<O>[];
  /** Survivors, with the strengths the strategy assigned. */
  selected: Bid<O>[];
  /** Raw bids that did not survive, in demon order. Empty under softmax. */
  suppressed: Bid<O>[];
}

/** Runs every demon and resolves their bids with an {@link InhibitionStrategy}. */
export interface Pandemonium<I, O> {
  /** Return the surviving bids. */
  compete(input: I): Bid<O>[];
  competeWithTrace(input: I): CompetitionTrace<O>;
}

/** Keep the highest-strength bid. */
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

/** Keep the `k` strongest bids, strongest first. */
export function topK<O>(k: number): InhibitionStrategy<O> {
  return {
    select(bids: Bid<O>[]): Bid<O>[] {
      return [...bids].sort((a, b) => b.strength - a.strength).slice(0, k);
    },
  };
}

/**
 * Keep every bid, setting its strength in place to its softmax probability.
 * Lower `temperature` concentrates probability on the strongest bid.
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

/** Create a {@link Pandemonium} over `demons`, resolved by `strategy`. */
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
