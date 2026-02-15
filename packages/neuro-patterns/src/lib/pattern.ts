export interface Participant {
  name: string;
  role: string;
}

export interface Collaboration {
  between: [string, string];
  description: string;
}

export interface KnownUse {
  model: string;
  description: string;
  reference?: string;
}

export interface Pattern<TParticipants extends string = string> {
  name: string;
  intent: string;
  motivation: string;
  participants: Record<TParticipants, Participant>;
  collaborations: Collaboration[];
  consequences: { benefits: string[]; liabilities: string[] };
  knownUses: KnownUse[];
  relatedPatterns: string[];
}
