/** A message competing for workspace access. */
export interface Broadcast<T> {
  content: T;
  /** Subscription name of the producer. The winner is withheld from it. */
  source: string;
  /** The highest salience wins. */
  salience: number;
}

/** Proposes broadcasts and receives winners from other specialists. */
export interface Specialist<T> {
  /** Return a broadcast sourced under this specialist's subscription name, or `null`. */
  propose(input: T): Broadcast<T> | null;
  receive(broadcast: Broadcast<T>): void;
}

/**
 * Bottleneck where broadcasts compete. Each ignition delivers the
 * highest-salience broadcast to every subscriber except its source.
 */
export interface Workspace<T> {
  /** Queue a broadcast for the next ignition. */
  submit(broadcast: Broadcast<T>): void;
  subscribe(name: string, specialist: Specialist<T>): void;
  /** Queue every non-null `propose(input)`, then {@link Workspace.ignite | ignite}. */
  compete(input: T): Broadcast<T> | null;
  /** Deliver the winner, clear the queue, and return the winner; `null` if the queue is empty. */
  ignite(): Broadcast<T> | null;
}

/** Create an empty {@link Workspace}. */
export function createWorkspace<T>(): Workspace<T> {
  const subscribers = new Map<string, Specialist<T>>();
  let pending: Broadcast<T>[] = [];

  function ignite(): Broadcast<T> | null {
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
  }

  return {
    submit(broadcast: Broadcast<T>): void {
      pending.push(broadcast);
    },

    subscribe(name: string, specialist: Specialist<T>): void {
      subscribers.set(name, specialist);
    },

    compete(input: T): Broadcast<T> | null {
      for (const specialist of subscribers.values()) {
        const proposal = specialist.propose(input);
        if (proposal !== null) pending.push(proposal);
      }
      return ignite();
    },

    ignite,
  };
}
