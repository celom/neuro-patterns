// ---------------------------------------------------------------------------
// Cognitive Loop — the tick engine
// ---------------------------------------------------------------------------
//
// One tick = one cognitive cycle. The tick function calls each stage
// in sequence, threading outputs through the signal bus. No stage
// "decides" what to do — each pattern's own logic handles that.
//
// The Global Workspace broadcast is the synchronization bottleneck
// (by design, per Baars). Before broadcast: parallel-style stages.
// After broadcast: deliberation stages. No central controller.

import type {
  AppraisalSignals,
  Broadcast,
  CompetitionTrace,
  CounterfactualOutcome,
  Divergence,
  GenerationContext,
  ModulatorChannel,
  ModulatorState,
  NarrativeState,
} from '@neuro-patterns/neuro-patterns';
import type { CognitiveTopology } from './topology.js';
import type { TickTrace } from './tick-trace.js';
import { createSignalBus } from './signal.js';

/**
 * A running cognitive loop instance.
 *
 * Call `tick()` to advance one cycle. Call `run(n)` for multiple.
 * Each tick returns a full inspectable trace.
 */
export interface CognitiveLoop<T> {
  /** Run one cognitive cycle. Returns the full trace. */
  tick(): TickTrace<T>;
  /** Run N ticks, returning all traces. */
  run(ticks: number): TickTrace<T>[];
  /** Current tick number (zero-based, increments after each tick). */
  readonly tickCount: number;
  /** The topology this loop is running. */
  readonly topology: CognitiveTopology<T>;
}

/**
 * Create a cognitive loop from a fully resolved topology.
 *
 * The topology must be built via `createTopology(...).build()`.
 * All pattern slots are filled (with no-ops for omitted patterns).
 */
export function createCognitiveLoop<T>(
  topology: CognitiveTopology<T>,
): CognitiveLoop<T> {
  let tickCount = 0;
  const bus = createSignalBus<T>();

  function tick(): TickTrace<T> {
    const startTime = Date.now();
    const currentTick = tickCount;
    bus.clear();

    const {
      adapter,
      transducer,
      predictiveHierarchy,
      pandemonium,
      workspace,
      dial,
      observer,
      narrativeSelf,
      consolidationLoop,
      counterfactualEngine,
      intentionalStance,
    } = topology;

    // -----------------------------------------------------------------------
    // 1. PERCEIVE — read from environment
    // -----------------------------------------------------------------------
    const percept = adapter.perceive();
    bus.emit({
      content: percept,
      source: 'adapter',
      stage: 'perceive',
      salience: 0.5,
      timestamp: 0,
    });

    // -----------------------------------------------------------------------
    // 2. PREDICT — run predictive hierarchy
    // -----------------------------------------------------------------------
    const trace = predictiveHierarchy.processWithTrace(percept);
    const prediction = trace.output;
    const predictionErrors = trace.errors.length > 0 ? trace.errors : null;

    bus.emit({
      content: prediction,
      source: 'predictive-hierarchy',
      stage: 'predict',
      salience: 0.5,
      timestamp: 1,
    });

    // -----------------------------------------------------------------------
    // 3. SURPRISE — run afferent transducer for appraisal
    // -----------------------------------------------------------------------
    const appraisal: AppraisalSignals = transducer.transduce(percept);

    bus.emit({
      content: percept,
      source: 'transducer',
      stage: 'surprise',
      salience: appraisal.salience,
      timestamp: 2,
    });

    // -----------------------------------------------------------------------
    // 4. MODULATE — apply drives to dial, then tick
    // -----------------------------------------------------------------------
    for (const drive of appraisal.drives) {
      dial.drive(drive);
    }
    dial.tick();

    const modulatorState = { ...dial.state } as Record<
      ModulatorChannel,
      ModulatorState
    >;

    // -----------------------------------------------------------------------
    // 5. COMPETE — pandemonium selects among competing interpretations
    // -----------------------------------------------------------------------
    const competitionTrace: CompetitionTrace<T> =
      pandemonium.competeWithTrace(percept);

    // Submit top bids to workspace
    for (const bid of competitionTrace.selected) {
      workspace.submit({
        content: bid.output,
        source: 'pandemonium',
        salience: bid.strength,
      });
    }

    // Also submit appraisal-driven broadcast
    if (appraisal.salience > 0) {
      workspace.submit({
        content: percept,
        source: 'transducer',
        salience: appraisal.salience,
      });
    }

    // -----------------------------------------------------------------------
    // 6. BROADCAST — workspace ignition
    // -----------------------------------------------------------------------
    const broadcast: Broadcast<T> | null = workspace.ignite();

    if (broadcast) {
      bus.emit({
        content: broadcast.content,
        source: broadcast.source,
        stage: 'broadcast',
        salience: broadcast.salience,
        timestamp: 3,
      });
    }

    // -----------------------------------------------------------------------
    // 7. DELIBERATE — counterfactuals + intentional stance + repertoire
    // -----------------------------------------------------------------------

    // Assemble generation context from available data
    const recentErrors: number[] = predictionErrors
      ? predictionErrors.map(() => appraisal.salience)
      : [];
    const narrativeEpisodes =
      narrativeSelf.currentState?.trajectory ?? [];
    const explorationBreadth =
      dial.state['dopamine']?.effective ?? 0.5;

    const generationContext: GenerationContext<T> = {
      recentErrors,
      recentDivergences: [],
      narrativeEpisodes,
      explorationBreadth,
    };

    const counterfactuals: CounterfactualOutcome<T>[] =
      counterfactualEngine.evaluate(percept, generationContext);

    // Intentional stance — model other agents
    intentionalStance.interpret();

    // -----------------------------------------------------------------------
    // 8. OBSERVE — metacognitive self-monitoring
    // -----------------------------------------------------------------------
    const divergences: Divergence<T>[] = observer.observe();

    // Feed divergences back into generation context for next tick
    // (divergences inform counterfactual generation on subsequent ticks)

    // -----------------------------------------------------------------------
    // 9. NARRATE — reconstruct self-model
    // -----------------------------------------------------------------------
    let narrativeState: NarrativeState<T> | null = null;
    narrativeState = narrativeSelf.reconstruct();

    // -----------------------------------------------------------------------
    // 10. ACT — select and enact action
    // -----------------------------------------------------------------------
    // Priority chain (no homunculus — just fallback):
    // 1. Broadcast winner (if workspace ignited)
    // 2. Top competition bid (if pandemonium ran)
    // 3. Prediction (if hierarchy ran)
    // 4. Raw percept (fallback)
    let action: T;
    if (broadcast) {
      action = broadcast.content;
    } else if (competitionTrace.selected.length > 0) {
      action = competitionTrace.selected[0].output;
    } else if (prediction !== percept) {
      action = prediction;
    } else {
      action = percept;
    }

    adapter.act(action);

    bus.emit({
      content: action,
      source: 'loop',
      stage: 'act',
      salience: 1,
      timestamp: 4,
    });

    // -----------------------------------------------------------------------
    // 11. CONSOLIDATE — encode experience, run consolidation cycle
    // -----------------------------------------------------------------------
    consolidationLoop.buffer.encode(percept, appraisal.salience);
    consolidationLoop.cycle();

    // -----------------------------------------------------------------------
    // Assemble trace
    // -----------------------------------------------------------------------
    const tickTrace: TickTrace<T> = {
      tickNumber: currentTick,
      timestamp: startTime,
      percept,
      appraisal,
      prediction,
      predictionErrors,
      modulatorState,
      competitionTrace,
      broadcast,
      counterfactuals,
      divergences,
      narrativeState,
      action,
      signals: bus.all(),
      durationMs: Date.now() - startTime,
    };

    tickCount++;

    if (topology.onTick) {
      topology.onTick(tickTrace);
    }

    return tickTrace;
  }

  return {
    tick,

    run(n: number): TickTrace<T>[] {
      const traces: TickTrace<T>[] = [];
      for (let i = 0; i < n; i++) {
        traces.push(tick());
      }
      return traces;
    },

    get tickCount() {
      return tickCount;
    },

    get topology() {
      return topology;
    },
  };
}
