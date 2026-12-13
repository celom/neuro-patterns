# @neuro-patterns/cognitive-loop

A tick-based cognitive architecture that wires 12 [neuro-patterns](../neuro-patterns/) into a running cognitive loop. No central controller, no homunculus — just competing and cooperating processes synchronized through a Global Workspace broadcast.

## The idea

Each tick is one "moment of experience":

```
perceive → cross-check → predict → surprise → modulate → compete →
broadcast → deliberate → observe → narrate → act → consolidate
```

This is not a pipeline. The Global Workspace broadcast is the synchronization bottleneck — the only point where all subsystems share context. Before broadcast, stages run in parallel-style (perception, cross-check, prediction, appraisal, modulation, competition). After broadcast, deliberation stages (counterfactuals, theory of mind, metacognition, narrative) operate on the shared representation. Action selection follows a priority chain with no central decision-maker.

The architecture implements three theories simultaneously:

- **Baars' Global Workspace Theory** — serial bottleneck for information integration
- **Dennett's Multiple Drafts** — no privileged "Cartesian theater"; competing interpretations fight it out
- **Deutsch's error-correction** — prediction errors and divergence detection drive learning

## Quick start

```typescript
import { createTopology, createCognitiveLoop } from '@neuro-patterns/cognitive-loop';
import {
  createPredictiveHierarchy,
  createPandemonium,
  createWorkspace,
  winnerTakeAll,
} from '@celom/neuro-patterns';

// 1. Define a domain adapter — the only domain-specific code
const adapter = {
  perceive: () => readSensorData(),
  act: (action) => executeAction(action),
  magnitude: (value) => Math.abs(value),
};

// 2. Wire patterns into a topology
const topology = createTopology(adapter)
  .withPrediction(createPredictiveHierarchy([myLayer]))
  .withCompetition(createPandemonium(myDemons, winnerTakeAll()))
  .withWorkspace(createWorkspace())
  .build();

// 3. Run
const loop = createCognitiveLoop(topology);
const trace = loop.tick();   // one cognitive cycle
const traces = loop.run(100); // 100 cycles
```

Every pattern is optional. Omit any `.with*()` call and that slot gets a no-op default. Start with just an adapter and add patterns incrementally.

## Architecture

### The tick cycle

Each of the 12 stages maps to one or more neuro-patterns:

| Stage | Pattern(s) | What happens |
|---|---|---|
| **Perceive** | Domain Adapter | Read raw input from the environment |
| **Cross-check** | Adaptive Repertoire | Combine the members' readings of the input; later stages see the combined output, or the raw input when no member contributes |
| **Predict** | Predictive Loop | Generate top-down prediction, compute error signals |
| **Surprise** | Afferent Transducer | Appraise input across 5 dimensions (valence, arousal, novelty, goal-relevance, conflict) |
| **Modulate** | Neuromodulatory Dial | Apply drives from appraisal, adjust gain functions across all patterns |
| **Compete** | Pandemonium Engine | Run competing interpretations, select winners via inhibition |
| **Broadcast** | Global Workspace | Highest-salience signal wins workspace access, disseminated to all subscribers |
| **Deliberate** | Counterfactual Engine, Intentional Stance | Explore "what if?" from the actual state `select` picks (default: the bottom layer's state), score the stance's last prediction against its tap, then attribute beliefs/desires and predict again |
| **Observe** | Heterophenomenological Observer | Detect divergences between the self-reports and observations `feed` returned from the previous tick's trace |
| **Narrate** | Narrative Self Aggregator | Reconstruct a coherent self-model from episodic traces |
| **Act** | Domain Adapter | Enact the selected action into the environment |
| **Consolidate** | Memory Consolidation Loop | Encode experience, replay for slow learning |

### Action selection

No homunculus decides what to do. Action follows a priority chain:

1. **Broadcast winner** — if the workspace ignited, its content becomes the action
2. **Top competition bid** — if pandemonium ran but workspace didn't ignite
3. **Prediction** — if the hierarchy produced a non-trivial output
4. **Percept** — fallback (echo the cross-checked input)

### Topology builder

The `createTopology(adapter)` builder provides a fluent API to wire patterns:

```typescript
createTopology(adapter)
  .withTransducer(transducer)         // Afferent Transducer
  .withPrediction(hierarchy)          // Predictive Loop
  .withCompetition(pandemonium)       // Pandemonium Engine
  .withWorkspace(workspace)           // Global Workspace
  .withDial(dial)                     // Neuromodulatory Dial
  .withObserver(observer, feed)       // Heterophenomenological Observer; `feed` supplies reports and observations
  .withNarrative(narrativeSelf)       // Narrative Self Aggregator
  .withConsolidation(consolidation)   // Memory Consolidation Loop
  .withCounterfactuals(engine, select) // Counterfactual Engine; `select` picks the actual state
  .withIntentionalStance(stance, tap) // Intentional Stance Adapter; optional `tap` (the BehaviorTap it wraps) enables scoring
  .withRepertoire(repertoire)         // Adaptive Repertoire
  .withOnTick(trace => log(trace))    // tick callback
  .build()
```

The dial modulates other patterns only through gains registered on it; the loop wires none. For example:

- Norepinephrine sets the hierarchy's precision: `norepinephrineToPrecisionGain(hierarchy.setPrecision, min, max)`.
- Acetylcholine sets the repertoire's learning rate: `acetylcholineToLearningRate(repertoire.setLearningRate, min, max)`.

### Tick trace

Every tick produces a `TickTrace<T>` — a complete, inspectable record of the cognitive cycle:

```typescript
interface TickTrace<T> {
  tickNumber: number;
  timestamp: number;
  percept: T;                    // raw, before cross-check
  repertoire: CrossCheckResult<T>;
  appraisal: AppraisalSignals | null;
  prediction: T | null;
  predictionErrors: T[] | null;
  modulatorState: Record<ModulatorChannel, ModulatorState> | null;
  competitionTrace: CompetitionTrace<T> | null;
  broadcast: Broadcast<T> | null;
  counterfactuals: CounterfactualOutcome<T>[];
  interpretation?: InterpretResult<T>;
  divergences: Divergence<T>[];
  narrativeState: NarrativeState<T> | null;
  action: T;
  signals: readonly Signal<T>[];
  durationMs: number;
}
```

Traces are pure data — serializable, replayable, diffable. The Heterophenomenological Observer is the debugger that runs *inside* the loop; the tick trace is the debugger that runs *outside*.

### Signal bus

The `SignalBus<T>` carries typed messages between stages within a single tick. It is **not** a persistent event bus — signals are cleared at tick boundaries. Cross-tick persistence is handled by Memory Consolidation, except observer divergences: the loop passes each tick's divergence magnitudes to the next tick's counterfactual generation.

```typescript
const bus = createSignalBus<number>();
bus.emit({ content: 42, source: 'predictor', stage: 'predict', salience: 0.8, timestamp: 1 });
const signals = bus.drain('predict'); // get and remove
bus.clear();                          // tick boundary
```

## Domain adapter

The only integration point for domain-specific code:

```typescript
interface DomainAdapter<T> {
  perceive(): T;             // read from the world
  act(action: T): void;      // write to the world
  magnitude(value: T): number; // size of a value; ranks prediction errors for counterfactuals
}
```

Examples:

```typescript
// Trading agent
const trader = {
  perceive: () => oandaFeed.latestTick(),
  act: (order) => broker.submit(order),
  magnitude: (tick) => Math.abs(tick.price),
};

// Incident responder
const responder = {
  perceive: () => pagerduty.getLatestAlert(),
  act: (action) => slack.postMessage(action),
  magnitude: (alert) => alert.severity,
};

// Game AI
const npc = {
  perceive: () => gameWorld.getState(),
  act: (move) => gameWorld.executeMove(move),
  magnitude: (state) => state.distanceToGoal,
};
```

## Design principles

**No central controller.** The tick function is a sequential pipeline, not a decision-maker. Each pattern's own logic handles its concerns. The Global Workspace is a coordination mechanism (via salience competition), not a controller.

**Patterns are optional.** Wire in only what you need. A minimal loop with just an adapter is valid. Add prediction when you need forecasting. Add competition when you have multiple interpretations. Add the observer when you want metacognition.

**Substrate independence.** The loop is generic over `T`. Wire in neural networks, rule-based systems, LLM calls, or simple heuristics — the emergent behavior comes from the topology, not the substrate.

**Every tick is inspectable.** The `TickTrace` captures every intermediate value. No hidden state, no side channels. Debugging a cognitive architecture should be as straightforward as debugging a function.

## Modules

| Module | Exports |
|---|---|
| `signal` | `Signal<T>`, `SignalBus<T>`, `CycleStage`, `createSignalBus()` |
| `domain-adapter` | `DomainAdapter<T>` |
| `tick-trace` | `TickTrace<T>` |
| `defaults` | `noopTransducer()`, `noopPredictiveHierarchy()`, `noopPandemonium()`, `noopDialController()`, `noopObserver()`, `noopNarrativeSelf()`, `noopConsolidationLoop()`, `noopCounterfactualEngine()`, `noopIntentionalStance()`, `noopRepertoire()` |
| `topology` | `CognitiveTopology<T>`, `TopologyBuilder<T>`, `createTopology()` |
| `cognitive-loop` | `CognitiveLoop<T>`, `createCognitiveLoop()` |

## Testing

```bash
bunx nx test cognitive-loop
```

12 tests across 5 suites: signal bus, topology builder, minimal loop, loop with prediction, loop with competition + broadcast, loop with consolidation, and tick trace structure validation.
