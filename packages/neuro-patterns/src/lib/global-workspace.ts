import type { NeuralPattern } from './neural-pattern.js';

/** A message competing for workspace access. */
export interface Broadcast<T> {
  /** The payload disseminated to subscribers when this broadcast wins. */
  content: T;
  /** Identifier of the specialist that produced this broadcast. */
  source: string;
  /** Priority score — higher salience wins the competition. */
  salience: number;
}

/**
 * A domain-specific processor that proposes broadcasts and reacts to
 * broadcasts from other specialists.
 */
export interface Specialist<T> {
  /** Evaluate input and optionally produce a broadcast to compete for workspace access. */
  propose(input: T): Broadcast<T> | null;
  /** Handle a winning broadcast from another specialist. */
  receive(broadcast: Broadcast<T>): void;
}

/**
 * A shared bottleneck where broadcasts compete for access. On each
 * ignition cycle the highest-salience broadcast wins and is disseminated
 * to every subscribed specialist except the source.
 */
export interface Workspace<T> {
  /** Queue a broadcast for the next ignition cycle. */
  submit(broadcast: Broadcast<T>): void;
  /** Register a specialist to receive winning broadcasts. */
  subscribe(name: string, specialist: Specialist<T>): void;
  /**
   * Run one competition cycle: select the highest-salience pending
   * broadcast, deliver it to all subscribers (except the source),
   * and clear the queue. Returns the winner, or `null` if nothing
   * was pending.
   */
  ignite(): Broadcast<T> | null;
}

/** Create an empty {@link Workspace} with no subscribers or pending broadcasts. */
export function createWorkspace<T>(): Workspace<T> {
  const subscribers = new Map<string, Specialist<T>>();
  let pending: Broadcast<T>[] = [];

  return {
    submit(broadcast: Broadcast<T>): void {
      pending.push(broadcast);
    },

    subscribe(name: string, specialist: Specialist<T>): void {
      subscribers.set(name, specialist);
    },

    ignite(): Broadcast<T> | null {
      if (pending.length === 0) return null;

      let winner = pending[0];
      for (let i = 1; i < pending.length; i++) {
        if (pending[i].salience > winner.salience) {
          winner = pending[i];
        }
      }

      for (const [name, specialist] of subscribers) {
        if (name !== winner.source) {
          specialist.receive(winner);
        }
      }

      pending = [];
      return winner;
    },
  };
}

type GlobalWorkspaceParticipants = 'specialist' | 'broadcast' | 'workspace';

/** Pattern descriptor for the Global Workspace Broadcast architecture. */
export const GLOBAL_WORKSPACE: NeuralPattern<GlobalWorkspaceParticipants> = {
  name: 'Global Workspace Broadcast',
  intent:
    'Coordinate multiple specialist processors by having them compete for access to a shared workspace; the winning broadcast is disseminated to all other specialists.',
  motivation:
    'N specialists with direct interconnections require O(N\u00b2) communication channels — a combinatorial explosion that is biologically implausible and architecturally fragile. A serial bottleneck reduces this to O(N) at the cost of serialization: each specialist needs only one connection (to the workspace), and the workspace broadcasts to all. The bottleneck is not a limitation but a design feature — it forces salience-based prioritization, ensuring that only the most informative signal occupies the shared channel at any time. This is the minimal architecture for flexible information integration without combinatorial wiring. Maps to the prefrontal-parietal "ignition" network described in Global Neuronal Workspace theory (Baars 1988; Dehaene, Kerszberg & Changeux 1998; Dehaene & Changeux 2011).',
  participants: {
    specialist: {
      name: 'Specialist',
      role: 'A domain-specific processor that can both propose broadcasts (bid for workspace access) and receive broadcasts from others.',
    },
    broadcast: {
      name: 'Broadcast',
      role: 'Carries content from a source specialist along with a salience score that determines priority in the competition for workspace access.',
    },
    workspace: {
      name: 'Workspace',
      role: 'Manages the competition among submitted broadcasts and disseminates the winner to all subscribed specialists (excluding the source).',
    },
  },
  collaborations: [
    {
      between: ['specialist', 'workspace'],
      description:
        'Specialists submit broadcasts to the workspace and receive winning broadcasts from it.',
    },
    {
      between: ['workspace', 'broadcast'],
      description:
        'The workspace selects the highest-salience broadcast and distributes it to subscribers.',
    },
  ],
  consequences: {
    benefits: [
      'Decouples specialists — they communicate only through the workspace, not directly.',
      'Salience-based competition provides a natural attention mechanism.',
      'Adding new specialists requires no changes to existing ones.',
    ],
    liabilities: [
      'The workspace is a serial bottleneck — only one broadcast wins per ignition cycle.',
      'Specialists with consistently low salience may be starved of workspace access.',
      'Broadcast semantics must be general enough for all specialists to interpret.',
      'The broadcast mechanism models information access and routing — making content globally available for processing — but does not address phenomenal experience. Systems implementing this pattern achieve flexible information sharing, not consciousness.',
      'COMPOSITIONAL CONSCIOUSNESS NOTE: when composed with Observer (divergence detection), Narrative Self (identity construction), Counterfactual Engine (hypothetical reasoning), and Intentional Stance (mental state attribution), the resulting system exhibits most functional properties that consciousness theories attempt to explain. Whether such composition constitutes consciousness, or merely a functional analog, is a genuinely open question this catalog does not resolve.',
    ],
  },
  knownUses: [
    {
      model: 'Global Workspace Theory (Baars 1988)',
      description:
        'Cognitive architecture modeling information integration, where the most salient signal is broadcast to widespread specialist processors. Baars proposed that this integration mechanism correlates with conscious awareness, though the broadcast itself explains information routing rather than the subjective character of awareness.',
    },
    {
      model: 'Transformer Cross-Attention',
      description:
        'Queries from one modality attend over keys/values from another, analogous to specialists sharing information through a common representational space.',
    },
  ],
  relatedPatterns: [
    'Pandemonium Engine',
    'Predictive Loop',
    'Memory Consolidation Loop',
    'Heterophenomenological Observer',
    'Adaptive Repertoire',
    'Neuromodulatory Dial',
    'Narrative Self Aggregator',
  ],
};
