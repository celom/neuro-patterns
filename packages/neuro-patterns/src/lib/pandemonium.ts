import type { NeuralPattern } from './neural-pattern.js';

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

type PandemoniumParticipants =
  | 'demon'
  | 'bid'
  | 'inhibitionStrategy'
  | 'pandemonium'
  | 'competitionTrace';

/** Pattern descriptor for the Pandemonium Engine architecture. */
export const PANDEMONIUM: NeuralPattern<PandemoniumParticipants> = {
  name: 'Pandemonium Engine',
  intent:
    'Organize processing as a collection of independent competing specialists (demons) whose outputs are resolved through lateral inhibition into a coherent response.',
  motivation:
    'Competition is the minimal architecture for flexible resource allocation under uncertainty. When the system cannot know in advance which specialist will be right for a given input, it must run all candidates and let their outputs compete. A serial pipeline commits to a fixed processing order; a parallel-with-competition architecture defers commitment until evidence (bid strengths) is available. Lateral inhibition resolves the competition without a central arbiter — the architecture is intrinsically anti-Cartesian. This maps to GABAergic lateral inhibition in cortical columns and the basal ganglia direct/indirect pathway for action selection (Shadlen & Newsome 2001; Mink 1996).',
  participants: {
    demon: {
      name: 'Demon',
      role: 'An independent specialist that evaluates an input and produces a bid with a confidence/strength score.',
    },
    bid: {
      name: 'Bid',
      role: 'Carries a demon output together with a strength signal indicating confidence or salience.',
    },
    inhibitionStrategy: {
      name: 'InhibitionStrategy',
      role: 'Determines how competition among bids is resolved — e.g., winner-take-all, top-K, or softmax redistribution.',
    },
    pandemonium: {
      name: 'Pandemonium',
      role: 'Orchestrates the competition: runs all demons, collects bids, and applies the inhibition strategy.',
    },
    competitionTrace: {
      name: 'CompetitionTrace',
      role: 'Records all bids before and after inhibition — the full competition event as pure data.',
    },
  },
  collaborations: [
    {
      between: ['pandemonium', 'demon'],
      description:
        'The pandemonium broadcasts the input to all demons and collects their bids.',
    },
    {
      between: ['pandemonium', 'inhibitionStrategy'],
      description:
        'After collecting bids, the pandemonium delegates selection to the inhibition strategy.',
    },
  ],
  consequences: {
    benefits: [
      'Trivially parallelizable — demons are independent.',
      'Adding or removing demons does not change the architecture.',
      'Different inhibition strategies produce qualitatively different behavior (hard attention, soft attention, ensemble) with no structural change.',
    ],
    liabilities: [
      'No coordination between demons — they cannot share intermediate results.',
      'Winner-take-all can be brittle when bid strengths are close.',
      'Softmax can dilute a clear winner when many weak alternatives exist.',
    ],
  },
  knownUses: [
    {
      model: "Selfridge's Pandemonium (1959)",
      description:
        'Original cognitive architecture where "demons" at multiple levels shriek proportionally to stimulus match and the loudest wins.',
    },
    {
      model: 'Mixture of Experts (Jacobs et al. 1991)',
      description:
        'A gating network selects among expert sub-networks, each specializing in a region of input space.',
    },
  ],
  relatedPatterns: [
    'Global Workspace Broadcast',
    'Predictive Loop',
    'Memory Consolidation Loop',
    'Heterophenomenological Observer',
    'Adaptive Repertoire',
    'Neuromodulatory Dial',
    'Narrative Self Aggregator',
  ],
};
