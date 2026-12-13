// ---------------------------------------------------------------------------
// Tick Trace — full inspectable record of one cognitive cycle
// ---------------------------------------------------------------------------

import type {
  AppraisalSignals,
  Broadcast,
  CompetitionTrace,
  CounterfactualOutcome,
  CrossCheckResult,
  Divergence,
  InterpretResult,
  ModulatorChannel,
  ModulatorState,
  NarrativeState,
} from '@celom/neuro-patterns';
import type { Signal } from './signal.js';

/**
 * Complete trace of one cognitive tick.
 *
 * Pure data — inspectable, serializable, replayable.
 * The Heterophenomenological Observer runs inside the loop;
 * the trace is the external debugger.
 */
export interface TickTrace<T> {
  /** Which tick this is (zero-based). */
  tickNumber: number;
  /** Wall-clock timestamp at tick start. */
  timestamp: number;

  // --- Per-stage outputs ---

  /** Raw input from domain adapter. */
  percept: T;
  /**
   * Repertoire cross-check of `percept`. Later stages see its output when
   * `contributors > 0`, else `percept`.
   */
  repertoire: CrossCheckResult<T>;
  /** Afferent transducer appraisal output (null if no transducer). */
  appraisal: AppraisalSignals | null;
  /** Top-level prediction from hierarchy (null if no hierarchy). */
  prediction: T | null;
  /** Per-layer prediction errors (null if no hierarchy). */
  predictionErrors: T[] | null;
  /** Modulator state after tick (null if no dial). */
  modulatorState: Record<ModulatorChannel, ModulatorState> | null;
  /** Full pandemonium competition record (null if no pandemonium). */
  competitionTrace: CompetitionTrace<T> | null;
  /** Winning broadcast from workspace (null if no workspace or nothing pending). */
  broadcast: Broadcast<T> | null;
  /** Counterfactual outcomes explored this tick. */
  counterfactuals: CounterfactualOutcome<T>[];
  /** Intentional stance attributions and prediction, after scoring the previous prediction. */
  interpretation?: InterpretResult<T>;
  /** Observer divergences detected this tick. */
  divergences: Divergence<T>[];
  /** Narrative state after reconstruction (null if no narrative self). */
  narrativeState: NarrativeState<T> | null;
  /** The action produced and enacted. */
  action: T;

  // --- Aggregate ---

  /** All signals emitted during this tick. */
  signals: readonly Signal<T>[];
  /** Total tick duration in milliseconds. */
  durationMs: number;
}
