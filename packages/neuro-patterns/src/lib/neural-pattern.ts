/** A named role within a pattern (e.g. "Specialist", "Demon"). */
export interface Participant {
  /** Display name of the participant. */
  name: string;
  /** What this participant does within the pattern. */
  role: string;
}

/** A directed interaction between two participants. */
export interface Collaboration {
  /** The two participant keys involved. */
  between: [string, string];
  /** How the participants interact. */
  description: string;
}

/** A real-world architecture or model that employs this pattern. */
export interface KnownUse {
  /** Name of the model or system. */
  model: string;
  /** How the model employs the pattern. */
  description: string;
  /** Optional link to a paper, repo, or article. */
  reference?: string;
}

/**
 * A descriptor for a neural architecture pattern.
 *
 * Each pattern documents a recurring solution found across neural models —
 * its intent, the participants involved, how they collaborate, and the
 * trade-offs it introduces.
 *
 * @typeParam TParticipants - Union of participant key names, enabling
 *   type-safe access to {@link participants}.
 */
export interface NeuralPattern<TParticipants extends string = string> {
  /** Short, recognisable name (e.g. "Global Workspace Broadcast"). */
  name: string;
  /** One-sentence summary of the problem this pattern solves. */
  intent: string;
  /** Why this pattern exists — the forces that make it necessary. */
  motivation: string;
  /** The roles that collaborate to realise the pattern. */
  participants: Record<TParticipants, Participant>;
  /** How participants interact at runtime. */
  collaborations: Collaboration[];
  /** Trade-offs introduced by adopting the pattern. */
  consequences: { benefits: string[]; liabilities: string[] };
  /** Real models or architectures that employ this pattern. */
  knownUses: KnownUse[];
  /** Names of patterns that compose well with or are alternatives to this one. */
  relatedPatterns: string[];
}
