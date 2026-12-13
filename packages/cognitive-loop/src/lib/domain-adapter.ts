// ---------------------------------------------------------------------------
// Domain Adapter — the perceive/act boundary
// ---------------------------------------------------------------------------

/**
 * The only integration point for domain-specific code.
 *
 * Implementations translate between the domain (market feeds,
 * sensor data, API responses) and the cognitive loop's generic
 * signal type T.
 *
 * The Afferent Transducer sits between perceive() and the rest
 * of the loop, translating raw input into pattern-native signals.
 */
export interface DomainAdapter<T> {
  /** Read from the environment. Called at the start of each tick. */
  perceive(): T;
  /** Write to the environment. Called at the end of each tick. */
  act(action: T): void;
  /**
   * Size of a value, ≥ 0. The loop ranks prediction errors by it for
   * error-driven counterfactual generation.
   */
  magnitude(value: T): number;
}
