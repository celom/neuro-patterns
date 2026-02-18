import type { Bid } from '@neuro-patterns/neuro-patterns';
import type { TarsCognitiveInput, TarsDemonId } from './types';

// ---------------------------------------------------------------------------
// TARS Demon: competes for response strategy selection
// ---------------------------------------------------------------------------

export interface TarsDemon {
  id: TarsDemonId;
  evaluate(input: TarsCognitiveInput): Bid<number>;
  setBaseStrength(s: number): void;
}

export function createTarsDemon(
  id: TarsDemonId,
  initialStrength: number,
  evaluateFn: (input: TarsCognitiveInput, baseStrength: number) => number
): TarsDemon {
  let baseStrength = initialStrength;
  return {
    id,
    evaluate(input: TarsCognitiveInput): Bid<number> {
      const output = evaluateFn(input, baseStrength);
      return { output, strength: baseStrength };
    },
    setBaseStrength(s: number) {
      baseStrength = s;
    },
  };
}

// ---------------------------------------------------------------------------
// Initial demon strengths (exported for inner voice multiplier baseline)
// ---------------------------------------------------------------------------

export const DEMON_INITIAL_STRENGTHS: Record<string, number> = {
  'direct-answer': 80,
  'humor-deflect': 40,
  'clarify-question': 30,
  'reference-prior': 20,
  'challenge-premise': 25,
};

// ---------------------------------------------------------------------------
// The 5 competing response strategies
// ---------------------------------------------------------------------------

export function createTarsDemons(): TarsDemon[] {
  return [
    // Direct answer: strong by default, boosted by high complexity
    createTarsDemon('direct-answer', 80, (input, base) =>
      Math.min(100, base * (0.5 + input.complexityScore / 200))
    ),

    // Humor deflection: boosted by humor dial, reduced by high complexity
    createTarsDemon('humor-deflect', 40, (input, base) =>
      Math.min(100, base * (input.humorLevel / 100) * (1 - input.complexityScore / 200))
    ),

    // Clarifying question: boosted by high disagreement (ambiguous input)
    createTarsDemon('clarify-question', 30, (input, base) =>
      Math.min(100, base * (0.3 + input.disagreement * 2))
    ),

    // Reference prior context: boosted by conversation length
    createTarsDemon('reference-prior', 20, (input, base) =>
      Math.min(100, base * Math.min(2, input.conversationLength / 5))
    ),

    // Challenge premise: boosted by strong negative sentiment
    createTarsDemon('challenge-premise', 25, (input, base) =>
      Math.min(100, base * Math.max(0, -input.sentimentScore / 50))
    ),
  ];
}
