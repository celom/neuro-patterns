// ---------------------------------------------------------------------------
// Topology — declares which patterns participate in the cognitive loop
// ---------------------------------------------------------------------------

import type {
  AfferentTransducer,
  ConsolidationLoop,
  CounterfactualEngine,
  CycleTrace,
  DialController,
  IntentionalStanceAdapter,
  NarrativeSelf,
  Observer,
  Pandemonium,
  PredictiveHierarchy,
  Repertoire,
  Workspace,
} from '@celom/neuro-patterns';
import {
  bottomLayerState,
  noopConsolidationLoop,
  noopCounterfactualEngine,
  noopDialController,
  noopIntentionalStance,
  noopNarrativeSelf,
  noopObserver,
  noopPandemonium,
  noopPredictiveHierarchy,
  noopRepertoire,
  noopTransducer,
} from './defaults.js';
import type { DomainAdapter } from './domain-adapter.js';
import type { TickTrace } from './tick-trace.js';

/**
 * Full topology of a cognitive loop — which patterns are wired in.
 *
 * Only `adapter` is required. All pattern slots are filled —
 * omitted patterns get no-op defaults via the builder.
 */
export interface CognitiveTopology<T> {
  /** The perceive/act boundary (required). */
  adapter: DomainAdapter<T>;

  // --- Pattern instances (all filled, possibly with no-op defaults) ---
  transducer: AfferentTransducer<T>;
  predictiveHierarchy: PredictiveHierarchy<T>;
  pandemonium: Pandemonium<T, T>;
  workspace: Workspace<T>;
  dial: DialController;
  observer: Observer<T>;
  narrativeSelf: NarrativeSelf<T>;
  consolidationLoop: ConsolidationLoop<T>;
  counterfactualEngine: CounterfactualEngine<T>;
  /**
   * Picks the actual state the engine evaluates from the tick's sweep and
   * percept. Must match the engine's simulator input.
   */
  selectActualState: (trace: CycleTrace<T>, percept: T) => T;
  intentionalStance: IntentionalStanceAdapter<T>;
  repertoire: Repertoire<T, T>;

  /** Optional callback invoked after each tick with the full trace. */
  onTick?: (trace: TickTrace<T>) => void;
}

/**
 * Builder for ergonomic topology construction.
 *
 * All pattern slots default to no-ops. Call `.with*()` methods
 * to override with real pattern instances.
 */
export interface TopologyBuilder<T> {
  withTransducer(t: AfferentTransducer<T>): TopologyBuilder<T>;
  withPrediction(h: PredictiveHierarchy<T>): TopologyBuilder<T>;
  withCompetition(p: Pandemonium<T, T>): TopologyBuilder<T>;
  withWorkspace(w: Workspace<T>): TopologyBuilder<T>;
  withDial(d: DialController): TopologyBuilder<T>;
  withObserver(o: Observer<T>): TopologyBuilder<T>;
  withNarrative(n: NarrativeSelf<T>): TopologyBuilder<T>;
  withConsolidation(c: ConsolidationLoop<T>): TopologyBuilder<T>;
  /** `selectActualState` defaults to {@link bottomLayerState}. */
  withCounterfactuals(
    e: CounterfactualEngine<T>,
    selectActualState?: (trace: CycleTrace<T>, percept: T) => T,
  ): TopologyBuilder<T>;
  withIntentionalStance(a: IntentionalStanceAdapter<T>): TopologyBuilder<T>;
  withRepertoire(r: Repertoire<T, T>): TopologyBuilder<T>;
  withOnTick(cb: (trace: TickTrace<T>) => void): TopologyBuilder<T>;
  build(): CognitiveTopology<T>;
}

/** Create a topology builder. Only the domain adapter is required. */
export function createTopology<T>(
  adapter: DomainAdapter<T>,
): TopologyBuilder<T> {
  const topology: CognitiveTopology<T> = {
    adapter,
    transducer: noopTransducer<T>(),
    predictiveHierarchy: noopPredictiveHierarchy<T>(),
    pandemonium: noopPandemonium<T>(),
    workspace: {
      submit() {
        /* no-op */
      },
      subscribe() {
        /* no-op */
      },
      compete() {
        return null;
      },
      ignite() {
        return null;
      },
    },
    dial: noopDialController(),
    observer: noopObserver<T>(),
    narrativeSelf: noopNarrativeSelf<T>(),
    consolidationLoop: noopConsolidationLoop<T>(),
    counterfactualEngine: noopCounterfactualEngine<T>(),
    selectActualState: bottomLayerState,
    intentionalStance: noopIntentionalStance<T>(),
    repertoire: noopRepertoire<T>(),
  };

  const builder: TopologyBuilder<T> = {
    withTransducer(t) {
      topology.transducer = t;
      return builder;
    },
    withPrediction(h) {
      topology.predictiveHierarchy = h;
      return builder;
    },
    withCompetition(p) {
      topology.pandemonium = p;
      return builder;
    },
    withWorkspace(w) {
      topology.workspace = w;
      return builder;
    },
    withDial(d) {
      topology.dial = d;
      return builder;
    },
    withObserver(o) {
      topology.observer = o;
      return builder;
    },
    withNarrative(n) {
      topology.narrativeSelf = n;
      return builder;
    },
    withConsolidation(c) {
      topology.consolidationLoop = c;
      return builder;
    },
    withCounterfactuals(e, selectActualState = bottomLayerState) {
      topology.counterfactualEngine = e;
      topology.selectActualState = selectActualState;
      return builder;
    },
    withIntentionalStance(a) {
      topology.intentionalStance = a;
      return builder;
    },
    withRepertoire(r) {
      topology.repertoire = r;
      return builder;
    },
    withOnTick(cb) {
      topology.onTick = cb;
      return builder;
    },
    build() {
      return { ...topology };
    },
  };

  return builder;
}
