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
