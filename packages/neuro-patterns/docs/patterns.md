# Pattern Catalog: Detailed API Reference

This document provides detailed documentation for every pattern in the `neuro-patterns` library. Each entry covers the pattern's intent, neuroanatomical grounding, full API surface, algorithm, composition seams, and usage examples.

---

## Table of Contents

1. [NeuralPattern (Base Type)](#1-neuralpattern-base-type)
2. [Predictive Loop](#2-predictive-loop)
3. [Pandemonium Engine](#3-pandemonium-engine)
4. [Global Workspace Broadcast](#4-global-workspace-broadcast)
5. [Memory Consolidation Loop](#5-memory-consolidation-loop)
6. [Heterophenomenological Observer](#6-heterophenomenological-observer)
7. [Adaptive Repertoire](#7-adaptive-repertoire)
8. [Neuromodulatory Dial](#8-neuromodulatory-dial)
9. [Narrative Self Aggregator](#9-narrative-self-aggregator)
10. [Repertoire of Counterfactuals](#10-repertoire-of-counterfactuals)
11. [Intentional Stance Adapter](#11-intentional-stance-adapter)
12. [Afferent Transducer](#12-afferent-transducer)
13. [Composition Map](#13-composition-map)

---

## 1. NeuralPattern (Base Type)

**Source:** `packages/neuro-patterns/src/lib/neural-pattern.ts`

The base schema that all 12 patterns conform to. Inspired by the Gang of Four pattern format, adapted for cognitive architecture with neuroanatomical grounding.

### Types

```typescript
interface Participant {
  name: string;
  description: string;
}

interface Collaboration {
  from: string;       // participant name
  to: string;         // participant name
  description: string;
}

interface KnownUse {
  model: string;
  description: string;
  reference?: string;
}

interface NeuralPattern<TParticipants extends string = string> {
  name: string;
  intent: string;                                    // one-sentence problem statement
  motivation: string;                                // why the pattern exists
  participants: Record<TParticipants, Participant>;  // named roles (type-safe)
  collaborations: Collaboration[];                   // directed interactions
  consequences: {
    benefits: string[];
    liabilities: string[];
  };
  knownUses: KnownUse[];
  relatedPatterns: string[];
}
```

### Design Rationale

The `NeuralPattern<TParticipants>` type is parameterized by participant names. This means that when you define a pattern descriptor, TypeScript enforces that collaborations only reference participants that actually exist. The type parameter flows through to provide autocompletion and compile-time checks on the participant record keys.

Every pattern in the catalog is a value conforming to this interface. The interface itself carries no runtime behavior -- it is a documentation and validation schema.

---

## 2. Predictive Loop

**Source:** `packages/neuro-patterns/src/lib/predictive-loop.ts`

### Intent

Model hierarchical prediction and error correction, where top-down predictions meet bottom-up evidence and the discrepancy drives learning.

### Neuroanatomical Grounding

Maps to predictive coding in the visual cortex (Rao & Ballard 1999) and the broader free-energy minimization framework (Friston 2010). Each layer corresponds to a cortical area that generates predictions for the area below it. Prediction errors propagate upward via superficial pyramidal cells; predictions propagate downward via deep pyramidal cells.

### Types

```typescript
interface PredictiveLayer<T> {
  predict(context: T): T;                     // generate top-down prediction
  computeError(prediction: T, actual: T): T;  // measure mismatch
  update(error: T): void;                     // adjust internal model
  state?(): T;                                // optional introspection hook
}

interface SettleOptions<T> {
  maxIterations: number;
  hasConverged?: (errors: T[], iteration: number) => boolean;
}

interface PredictiveHierarchy<T> {
  layers: PredictiveLayer<T>[];
  process(input: T): T;                                      // single sweep
  processWithTrace(input: T): CycleTrace<T>;                 // single sweep + diagnostics
  settle(input: T, options: SettleOptions<T>): SettlingTrace<T>; // iterative
}

interface CycleTrace<T> {
  actuals: T[];       // evidence at each layer (input at index 0)
  predictions: T[];   // top-down predictions per layer
  errors: T[];        // per-layer prediction errors
  output: T;          // top layer's post-update prediction
}

interface SettlingTrace<T> {
  iterations: CycleTrace<T>[];  // per-iteration snapshots
  converged: boolean;
  iterationCount: number;
  output: T;
}
```

### Factory

```typescript
function createPredictiveHierarchy<T>(
  layers: PredictiveLayer<T>[]
): PredictiveHierarchy<T>
```

Creates a hierarchy from an ordered array of layers (bottom-to-top).

### Algorithm

**Single sweep (`process` / `processWithTrace`):**

1. **Bottom-up pass:** Starting from raw input, collect the "actual" at each layer. The actual at layer 0 is the raw input; each subsequent layer's actual is derived from processing.
2. **Top-down pass:** Each layer generates a prediction, computes the error between its prediction and the actual, then updates its internal model based on the error.
3. **Output:** The top layer's post-update prediction is the hierarchy's output.

**Iterative settling (`settle`):**

1. Run repeated sweeps over the same input.
2. After each sweep, check `hasConverged(errors, iteration)`.
3. Stop when converged or `maxIterations` reached.
4. Return the full `SettlingTrace` with per-iteration snapshots.

### Usage Example

```typescript
import { createPredictiveHierarchy, PredictiveLayer } from 'neuro-patterns';

const layer: PredictiveLayer<number> = {
  model: 0,
  predict(context) { return this.model; },
  computeError(prediction, actual) { return actual - prediction; },
  update(error) { this.model += error * 0.1; },
  state() { return this.model; },
};

const hierarchy = createPredictiveHierarchy([layer]);
const output = hierarchy.process(42);

// Iterative settling with convergence check
const result = hierarchy.settle(42, {
  maxIterations: 100,
  hasConverged: (errors) => errors.every(e => Math.abs(e) < 0.01),
});
console.log(result.converged, result.iterationCount);
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| `state()` on layers | Heterophenomenological Observer | Layer state becomes a self-report source |
| `state()` on layers | Narrative Self | Layer states feed narrative trace construction |
| Layer as simulator | Repertoire of Counterfactuals | `predictiveLayerAsSimulator()` wraps a layer for decoupled simulation |
| Precision gain | Neuromodulatory Dial | NE channel modulates error sensitivity via gain function |

### Consequences

**Benefits:**
- Hierarchical decomposition of complex prediction problems
- Local learning rules (each layer only needs its own error)
- Iterative settling enables convergence to stable interpretations

**Liabilities:**
- Layer ordering matters -- incorrect hierarchy produces incoherent predictions
- Convergence is not guaranteed without appropriate hasConverged criteria
- Each layer must implement a compatible error metric

---

## 3. Pandemonium Engine

**Source:** `packages/neuro-patterns/src/lib/pandemonium.ts`

### Intent

Resolve parallel competition among independent specialists into a coherent decision without centralized control.

### Neuroanatomical Grounding

Maps to competitive selection in basal ganglia (action selection via striatal disinhibition), Selfridge's Pandemonium (1959), and Mixture of Experts architectures (Jacobs et al. 1991). The inhibition strategy corresponds to lateral inhibition circuits in cortical columns.

### Types

```typescript
interface Bid<O> {
  output: O;
  strength: number;   // salience / confidence
}

interface Demon<I, O> {
  evaluate(input: I): Bid<O>;
}

interface InhibitionStrategy<O> {
  select(bids: Bid<O>[]): Bid<O>[];
}

interface CompetitionTrace<O> {
  rawBids: Bid<O>[];       // all bids before inhibition
  selected: Bid<O>[];      // post-inhibition winners
  suppressed: Bid<O>[];    // eliminated bids
}

interface Pandemonium<I, O> {
  compete(input: I): Bid<O>[];                     // run, return winners
  competeWithTrace(input: I): CompetitionTrace<O>; // run with full trace
}
```

### Factories

```typescript
// Main factory
function createPandemonium<I, O>(
  demons: Demon<I, O>[],
  strategy: InhibitionStrategy<O>
): Pandemonium<I, O>

// Built-in inhibition strategies
function winnerTakeAll<O>(): InhibitionStrategy<O>
function topK<O>(k: number): InhibitionStrategy<O>
function softmax<O>(temperature: number): InhibitionStrategy<O>
```

### Inhibition Strategies

| Strategy | Behavior | Use When |
|----------|----------|----------|
| `winnerTakeAll()` | Returns single highest-strength bid | Decisive action needed (action selection, routing) |
| `topK(k)` | Returns top k bids sorted by strength | Fan-out to multiple processors (ensemble, parallel execution) |
| `softmax(temperature)` | Returns all bids with redistributed strengths via softmax | Stochastic exploration needed (reinforcement learning, game AI) |

The **softmax** strategy applies `exp(strength / temperature) / sum(exp(strengths / temperature))` to redistribute bid strengths as probabilities. Higher temperature produces more uniform distribution; lower temperature approaches winner-take-all.

### Algorithm

1. Broadcast the input to every demon simultaneously.
2. Collect each demon's bid (output + strength).
3. Pass all bids through the inhibition strategy.
4. Return the selected bids.

The `competeWithTrace` variant additionally separates raw bids into selected and suppressed sets for diagnostics.

### Usage Example

```typescript
import { createPandemonium, winnerTakeAll, Demon } from 'neuro-patterns';

const attackDemon: Demon<GameState, Action> = {
  evaluate(state) {
    return { output: 'attack', strength: state.enemyNearby ? 0.9 : 0.1 };
  },
};

const fleeDemon: Demon<GameState, Action> = {
  evaluate(state) {
    return { output: 'flee', strength: state.health < 20 ? 0.95 : 0.2 };
  },
};

const engine = createPandemonium(
  [attackDemon, fleeDemon],
  winnerTakeAll()
);

const [winner] = engine.compete(currentState);
console.log(winner.output); // 'attack' or 'flee'
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| Winning bid as broadcast | Global Workspace | Bid output becomes `Broadcast.content`, bid strength becomes `Broadcast.salience` |
| Demon from Repertoire | Adaptive Repertoire | `memberAsDemon()` wraps a repertoire member as a demon |
| Temperature modulation | Neuromodulatory Dial | `dopamineToPandemoniumTemperature()` maps DA level to softmax temperature |
| Strength modulation | Afferent Transducer | `appraisalModulatedDemon()` scales bid strength by appraisal dimension |

### Consequences

**Benefits:**
- Adding/removing specialists requires no changes to selection logic
- Swapping the inhibition strategy changes system behavior qualitatively
- Full trace enables debugging which demons are being suppressed

**Liabilities:**
- No communication between demons (no negotiation, only competition)
- Strength must be on a comparable scale across all demons
- Winner-take-all can oscillate when multiple demons have similar strength

---

## 4. Global Workspace Broadcast

**Source:** `packages/neuro-patterns/src/lib/global-workspace.ts`

### Intent

Provide selective, system-wide information sharing through a competitive bottleneck, without requiring combinatorial wiring between modules.

### Neuroanatomical Grounding

Maps to Baars' Global Workspace Theory (1988) and Dehaene's neuronal global workspace (2011). The workspace corresponds to the frontoparietal network that gates access to widespread cortical broadcasting. The bottleneck is the mechanism by which the brain converts massively parallel processing into a serial, coherent stream.

### Types

```typescript
interface Broadcast<T> {
  content: T;
  source: string;    // producer identifier
  salience: number;  // priority / urgency
}

interface Specialist<T> {
  propose(input: T): Broadcast<T> | null;     // bid for workspace
  receive(broadcast: Broadcast<T>): void;     // handle winner
}

interface Workspace<T> {
  submit(broadcast: Broadcast<T>): void;                    // queue a broadcast
  subscribe(name: string, specialist: Specialist<T>): void; // register specialist
  ignite(): Broadcast<T> | null;                            // run one competition cycle
}
```

### Factory

```typescript
function createWorkspace<T>(): Workspace<T>
```

### Algorithm

1. **Queue phase:** Specialists call `submit()` to queue broadcasts with salience scores.
2. **Ignition:** `ignite()` selects the highest-salience broadcast from the queue.
3. **Dissemination:** The winning broadcast is delivered to all subscribers via `receive()`, except the source specialist.
4. **Cleanup:** The queue is cleared after ignition.
5. **Return:** The winning broadcast (or null if the queue was empty).

### Usage Example

```typescript
import { createWorkspace, Specialist, Broadcast } from 'neuro-patterns';

const workspace = createWorkspace<string>();

const visionSpecialist: Specialist<string> = {
  propose(input) {
    return { content: `saw: ${input}`, source: 'vision', salience: 0.8 };
  },
  receive(broadcast) {
    console.log(`Vision received: ${broadcast.content} from ${broadcast.source}`);
  },
};

const audioSpecialist: Specialist<string> = {
  propose(input) {
    return { content: `heard: ${input}`, source: 'audio', salience: 0.6 };
  },
  receive(broadcast) {
    console.log(`Audio received: ${broadcast.content} from ${broadcast.source}`);
  },
};

workspace.subscribe('vision', visionSpecialist);
workspace.subscribe('audio', audioSpecialist);

// Vision wins (higher salience), audio receives the broadcast
workspace.submit({ content: 'danger ahead', source: 'vision', salience: 0.9 });
workspace.submit({ content: 'quiet hum', source: 'audio', salience: 0.3 });
const winner = workspace.ignite();
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| Pandemonium winning bid | Pandemonium Engine | Winning bid becomes a workspace submission |
| Broadcast to buffer | Memory Consolidation | Winning broadcast encoded as a memory trace |
| Appraisal to broadcast | Afferent Transducer | `appraisalAsBroadcast()` converts appraisal signals to salience-gated broadcasts |
| Broadcast to all | All patterns | Any pattern can subscribe as a specialist and react to system-wide events |

### Consequences

**Benefits:**
- O(n) wiring instead of O(n squared) -- each module connects to the workspace, not to every other module
- Adding a new subscriber requires zero changes to existing modules
- The bottleneck forces coherence -- the system commits to one message at a time

**Liabilities:**
- Serial bottleneck limits throughput to one broadcast per ignition cycle
- Salience scoring must be comparable across different specialist types
- Information not selected for broadcast is effectively invisible to the system

---

## 5. Memory Consolidation Loop

**Source:** `packages/neuro-patterns/src/lib/memory-consolidation.ts`

### Intent

Decouple the time of experience from the time of learning by buffering fast experiences and replaying selected subsets into a slow, durable learner.

### Neuroanatomical Grounding

Maps to the Complementary Learning Systems theory (McClelland et al. 1995). The experience buffer corresponds to hippocampal episodic memory (fast encoding, limited capacity, FIFO-like turnover). The consolidation target corresponds to neocortical semantic memory (slow learning, high capacity, resistant to catastrophic interference). Replay strategies correspond to sharp-wave ripple replay during sleep (Buzsaki 2015).

### Types

```typescript
interface Trace<T> {
  content: T;
  timestamp: number;  // buffer-local clock
  priority: number;   // replay priority
}

interface ExperienceBuffer<T> {
  encode(content: T, priority?: number): void;
  readonly size: number;
  readonly capacity: number;
  traces(): readonly Trace<T>[];
}

interface ReplayStrategy<T> {
  select(traces: readonly Trace<T>[]): Trace<T>[];
}

interface ConsolidationTarget<T> {
  consolidate(batch: T[]): void;
}

interface ConsolidationLoop<T> {
  readonly buffer: ExperienceBuffer<T>;
  readonly target: ConsolidationTarget<T>;
  cycle(): void;
}
```

### Factories

```typescript
function createExperienceBuffer<T>(capacity: number): ExperienceBuffer<T>

// Replay strategies
function uniformReplay<T>(batchSize: number): ReplayStrategy<T>
function prioritizedReplay<T>(batchSize: number): ReplayStrategy<T>
function sequentialReplay<T>(batchSize: number): ReplayStrategy<T>

// Main factory
function createConsolidationLoop<T>(
  buffer: ExperienceBuffer<T>,
  strategy: ReplayStrategy<T>,
  target: ConsolidationTarget<T>
): ConsolidationLoop<T>
```

### Replay Strategies

| Strategy | Selection Method | Use When |
|----------|-----------------|----------|
| `uniformReplay(batchSize)` | Random sample without replacement | Unbiased coverage of experience (standard DQN) |
| `prioritizedReplay(batchSize)` | Highest-priority traces first | Focus on surprising/important events (PER) |
| `sequentialReplay(batchSize)` | Most recent traces first | Preserving temporal structure matters (sequence learning) |

### Algorithm

**Buffer behavior:**
- `encode()` appends a trace with an auto-incrementing timestamp.
- When `size` exceeds `capacity`, the oldest trace is evicted (FIFO).
- Default priority is 0 if not specified.

**Consolidation cycle:**
1. The replay strategy selects a batch from the buffer's traces.
2. The batch contents (not full traces) are passed to `target.consolidate()`.
3. The target integrates the batch into its durable representation.

### Usage Example

```typescript
import {
  createExperienceBuffer,
  prioritizedReplay,
  createConsolidationLoop,
  ConsolidationTarget,
} from 'neuro-patterns';

const buffer = createExperienceBuffer<number>(1000);
const strategy = prioritizedReplay<number>(32);

const target: ConsolidationTarget<number> = {
  model: [],
  consolidate(batch) {
    this.model.push(...batch);
  },
};

const loop = createConsolidationLoop(buffer, strategy, target);

// During operation: encode experiences
buffer.encode(42, 0.9);   // high-priority experience
buffer.encode(17, 0.1);   // low-priority experience

// During downtime: consolidate
loop.cycle(); // replays high-priority traces into target
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| Broadcast to buffer | Global Workspace | Winning broadcasts encoded as traces |
| Replay to hierarchy | Predictive Loop | Replayed traces train the hierarchy |
| Counterfactuals to buffer | Repertoire of Counterfactuals | `outcomesAsTraces()` converts high-contrastive outcomes to prioritized traces |
| Appraisal to priority | Afferent Transducer | `appraisalToEncodingPriority()` converts salience to trace priority |
| Narrative target | Narrative Self | `narrativeAsConsolidationTarget()` triggers narrative reconstruction during replay |
| Temporal window | Neuromodulatory Dial | `serotoninToTemporalWindow()` modulates replay batch size or time horizon |

### Consequences

**Benefits:**
- Temporal decoupling: learn from experiences long after they occurred
- Prevents catastrophic forgetting through interleaved replay of old and new experiences
- Pluggable replay strategies change learning dynamics without touching the buffer or target

**Liabilities:**
- Bounded buffer means old experiences are eventually lost (FIFO eviction)
- Priority assignment is external -- bad priorities produce bad replay
- No guarantee that consolidation target learns correctly from the batch

---

## 6. Heterophenomenological Observer

**Source:** `packages/neuro-patterns/src/lib/heterophenomenological-observer.ts`

### Intent

Detect discrepancies between a system's self-reports and externally observable behavior, enabling metacognitive monitoring without requiring the observer to "understand" the system it monitors.

### Neuroanatomical Grounding

Maps to the anterior insula / dorsal anterior cingulate cortex (dACC) salience network (Craig 2009). The insula integrates interoceptive self-models; the dACC detects conflict between expected and actual states. Divergence detection corresponds to error-related negativity (ERN) signals. The approach is named after Dennett's heterophenomenology (1991) -- taking the subject's reports seriously as data without assuming they are veridical.

### Types

```typescript
interface SelfReport<T> {
  content: T;
  source: string;
  timestamp: number;
  confidence: number;
}

interface Observation<T> {
  content: T;
  probe: string;
  timestamp: number;
}

interface Divergence<T> {
  report: SelfReport<T>;
  observation: Observation<T>;
  magnitude: number;
  detectedAt: number;
}

interface DivergenceStrategy<T> {
  compare(report: SelfReport<T>, observation: Observation<T>): number | null;
}

interface CounterfactualProbe<T> {
  expectedObservation(report: SelfReport<T>): Observation<T>;
}

interface ModulationSignal<T> {
  divergence: Divergence<T>;
  target: string;
  adjustment: number;
}

type ModulationCallback<T> = (signal: ModulationSignal<T>) => void;

interface Observer<T> {
  collectReport(report: SelfReport<T>): void;
  collectObservation(observation: Observation<T>): void;
  detectDivergences(): Divergence<T>[];
  registerModulationTarget(name: string, callback: ModulationCallback<T>): void;
  observe(): Divergence<T>[];
  reports(): readonly SelfReport<T>[];
  observations(): readonly Observation<T>[];
}

interface ObserverConfig<T> {
  strategy: DivergenceStrategy<T>;
  counterfactualProbe?: CounterfactualProbe<T>;
  modulationThreshold?: number;
}
```

### Factories

```typescript
function createObserver<T>(config: ObserverConfig<T>): Observer<T>

// Divergence strategies (for numeric content)
function confidenceWeightedDivergence(timeWindow: number): DivergenceStrategy<number>
function thresholdDivergence(timeWindow: number, minDivergence: number): DivergenceStrategy<number>
function absoluteDivergence(timeWindow: number): DivergenceStrategy<number>
```

### Divergence Strategies

| Strategy | Comparison Method | Use When |
|----------|------------------|----------|
| `absoluteDivergence(timeWindow)` | `\|report - observation\|` within time window | Simple numeric monitoring |
| `confidenceWeightedDivergence(timeWindow)` | `\|report - observation\| * confidence` within time window | Account for self-reported certainty |
| `thresholdDivergence(timeWindow, minDivergence)` | Absolute difference, filtered by minimum | Ignore noise below a threshold |

All strategies only compare reports and observations whose timestamps are within `timeWindow` of each other. Returns `null` for pairs outside the window.

### Algorithm

1. **Collect:** Self-reports and observations accumulate in append-only logs.
2. **Detect:** `detectDivergences()` compares every report against every observation using the strategy. Non-null comparisons become `Divergence` entries.
3. **Counterfactual probing:** If a `counterfactualProbe` is configured, it generates expected observations from self-reports, adding them to the observation pool before comparison.
4. **Modulate:** `observe()` calls `detectDivergences()`, then for each divergence exceeding `modulationThreshold`, emits a `ModulationSignal` to all registered targets.

### Usage Example

```typescript
import { createObserver, absoluteDivergence } from 'neuro-patterns';

const observer = createObserver<number>({
  strategy: absoluteDivergence(100),
  modulationThreshold: 0.3,
});

// Model claims high confidence
observer.collectReport({
  content: 0.95,
  source: 'llm',
  timestamp: 1,
  confidence: 0.9,
});

// Evidence says otherwise
observer.collectObservation({
  content: 0.2,
  probe: 'retrieval-check',
  timestamp: 2,
});

// Register a handler for divergence
observer.registerModulationTarget('llm', (signal) => {
  console.log(`Divergence: ${signal.divergence.magnitude}`);
  // Trigger re-generation, retrieval augmentation, etc.
});

const divergences = observer.observe(); // detects gap, emits modulation
```

### Composition Seams

| Seam | Source Pattern | Mechanism |
|------|--------------|-----------|
| Narrative as self-report | Narrative Self | `narrativeAsSelfReport()` exposes coherence as a self-report |
| Stance as self-report | Intentional Stance | `stanceAsSelfReport()` exposes prediction accuracy as a self-report |
| Drafts as self-report | Afferent Transducer | `draftsAsSelfReport()` exposes appraisal drafts as self-reports |
| Observer to Dial | Neuromodulatory Dial | Modulation signals adjust channel levels |
| Observer to Counterfactuals | Repertoire of Counterfactuals | Divergence magnitudes feed `recentDivergences` in generation context |

### Consequences

**Benefits:**
- No Cartesian theater: the observer doesn't need to understand the system, only measure discrepancy
- Self-report / observation duality catches hallucination, silent degradation, and calibration drift
- Modulation feedback creates a closed loop without centralized control

**Liabilities:**
- Requires both self-reports and observations -- if either stream is absent, no divergence can be detected
- Time-window pairing may miss asynchronous divergences
- Observation probes must be independent of the system being monitored (no circular validation)

---

## 7. Adaptive Repertoire

**Source:** `packages/neuro-patterns/src/lib/adaptive-repertoire.ts`

### Intent

Maintain a diverse population of cooperative specialists whose aggregate output is more reliable than any individual, while actively preventing convergence to groupthink.

### Neuroanatomical Grounding

Maps to population coding in primary visual cortex (Pouget et al. 2000) and motor cortex population vectors (Georgopoulos et al. 1986). The Hebbian diversity strategy corresponds to BCM theory (Bienenstock, Cooper & Munro 1982). Homeostatic regulation maps to synaptic scaling and competitive normalization in cortical circuits (Turrigiano 2008).

### Types

```typescript
interface Contribution<O> {
  output: O;
  weight: number;      // population coupling coefficient
  memberId: string;
}

interface RepertoireMember<I, O> {
  readonly id: string;
  contribute(input: I): Contribution<O>;
}

interface CrossCheckResult<O> {
  output: O;
  disagreement: number;  // inter-member disagreement
  contributors: number;
}

interface CrossCheckAggregator<O> {
  aggregate(contributions: Contribution<O>[]): CrossCheckResult<O>;
}

interface DiversityStrategy<I, O> {
  update(input: I, contributions: Contribution<O>[]): Contribution<O>[];
}

interface HebbianConfig<O> {
  potentiationRate: number;  // LTP rate
  depressionRate: number;    // LTD rate
  coactivation: (output: O, input: O) => number;  // NMDA-like detector
}

interface HomeostaticRegulator<O> {
  regulate(contributions: Contribution<O>[]): Contribution<O>[];
}

interface HomeostaticConfig {
  totalWeightBudget: number;  // divisive normalization target
  minimumWeight: number;      // pruning threshold
  decayRate: number;          // synaptic scaling factor
}

interface Repertoire<I, O> {
  readonly members: readonly RepertoireMember<I, O>[];
  crossCheck(input: I): CrossCheckResult<O>;
}
```

### Factories

```typescript
// Main factory
function createRepertoire<I, O>(
  config: RepertoireConfig<I, O>
): Repertoire<I, O>

// Diversity strategies
function hebbianDiversity<O>(config: HebbianConfig<O>): DiversityStrategy<O, O>

// Homeostatic regulation
function createHomeostaticRegulator<O>(config: HomeostaticConfig): HomeostaticRegulator<O>

// Cross-check aggregators
function majorityCrossCheck<O>(): CrossCheckAggregator<O>
function weightedAverageCrossCheck(): CrossCheckAggregator<number>

// Composition bridge
function memberAsDemon<I, O>(member: RepertoireMember<I, O>): Demon<I, O>
```

### Hebbian Diversity Algorithm (BCM Learning)

1. **Compute sliding threshold (theta):** Mean weight across the population. This is the BCM modification threshold.
2. **For each member's contribution:**
   - Compute co-activation `c = coactivation(output, input)`.
   - If `c > 0`: **Potentiate (LTP)** -- increase weight by `potentiationRate * |weight - theta|`.
   - If `c <= 0`: **Depress (LTD)** -- decrease weight by `depressionRate`.
3. Weights that deviate from the population mean are potentiated more, encouraging diversity.

### Homeostatic Regulation (3-step)

1. **Synaptic scaling:** Multiply non-increasing weights by `decayRate` (activity-dependent decay).
2. **Competitive normalization:** Rescale all weights so they sum to `totalWeightBudget` (divisive normalization).
3. **Inactive pruning:** Zero out weights below `minimumWeight` (competitive elimination).

### Cross-Check Aggregators

| Aggregator | Output | Disagreement Metric |
|-----------|--------|---------------------|
| `majorityCrossCheck()` | Most-voted output (weighted by coupling) | `1 - (winner_weight_fraction)` |
| `weightedAverageCrossCheck()` | Weight-weighted mean (numeric only) | Weighted variance |

### Usage Example

```typescript
import {
  createRepertoire,
  hebbianDiversity,
  createHomeostaticRegulator,
  weightedAverageCrossCheck,
  memberAsDemon,
} from 'neuro-patterns';

const members = [
  { id: 'statistical', contribute: (input) => ({ output: zScore(input), weight: 1, memberId: 'statistical' }) },
  { id: 'ml-based', contribute: (input) => ({ output: isolationForest(input), weight: 1, memberId: 'ml-based' }) },
  { id: 'rule-based', contribute: (input) => ({ output: thresholdCheck(input), weight: 1, memberId: 'rule-based' }) },
];

const repertoire = createRepertoire({
  members,
  aggregator: weightedAverageCrossCheck(),
  diversity: hebbianDiversity({
    potentiationRate: 0.01,
    depressionRate: 0.005,
    coactivation: (output, input) => output * input,
  }),
  regulator: createHomeostaticRegulator({
    totalWeightBudget: 3.0,
    minimumWeight: 0.1,
    decayRate: 0.99,
  }),
});

const result = repertoire.crossCheck(sensorReading);
console.log(result.output, result.disagreement);

// Graduate best member into Pandemonium competition
const demon = memberAsDemon(members[0]);
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| `memberAsDemon()` | Pandemonium Engine | Repertoire member becomes a competitive demon (nursery-to-arena pipeline) |
| Learning rate | Neuromodulatory Dial | `acetylcholineToLearningRate()` modulates Hebbian potentiation/depression rates |
| Disagreement signal | Observer | High disagreement can be collected as a self-report |

### Consequences

**Benefits:**
- Ensemble output more reliable than any individual (uncorrelated errors cancel)
- Diversity maintenance prevents groupthink collapse
- `memberAsDemon()` bridge enables graduated promotion to competitive selection
- Disagreement metric is itself a useful signal (flags genuine uncertainty)

**Liabilities:**
- Requires multiple independent members (cost scales linearly)
- Hebbian learning assumes co-activation is measurable and meaningful
- Homeostatic regulation parameters require tuning per domain

---

## 8. Neuromodulatory Dial

**Source:** `packages/neuro-patterns/src/lib/neuromodulatory-dial.ts`

### Intent

Provide system-wide gain modulation through four neurochemically-inspired channels that reconfigure the operating parameters of all other patterns without carrying specific content.

### Neuroanatomical Grounding

Each channel maps to a real neuromodulatory nucleus:

| Channel | Nucleus | Function | Citation |
|---------|---------|----------|----------|
| Dopamine | VTA / SNc | Reward prediction error, exploration/exploitation balance | Schultz, Dayan & Montague 1997 |
| Norepinephrine | Locus coeruleus | Arousal, precision gain, signal-to-noise ratio | Aston-Jones & Cohen 2005 |
| Acetylcholine | Nucleus basalis | Learning rate, cortical plasticity gating | Hasselmo 2006 |
| Serotonin | Dorsal raphe | Temporal discounting, patience, time horizon | Miyazaki et al. 2014 |

### Types

```typescript
type ModulatorChannel = 'dopamine' | 'norepinephrine' | 'acetylcholine' | 'serotonin';

interface ModulatorState {
  tonic: number;                // slow baseline (0-1)
  phasic: number;               // fast transient (-1 to 1)
  readonly effective: number;   // clamped(tonic + phasic, 0, 1)
}

interface ModulatorDrive {
  channel: ModulatorChannel;
  magnitude: number;
  mode: 'tonic' | 'phasic';
  source: string;
}

interface GainFunction {
  channel: ModulatorChannel;
  targetParam: string;
  apply(effectiveLevel: number): void;
}

interface CrossChannelRule {
  source: ModulatorChannel;
  target: ModulatorChannel;
  interact(sourceEffective: number): ModulatorDrive;
}

interface DecayConfig {
  rate: number;       // multiplicative per tick
  threshold: number;  // snap-to-zero point
}

interface HomeostasisConfig {
  setPoint: number;   // target tonic level
  rate: number;       // drift rate per tick
}

interface DialConfig {
  initialState: Record<ModulatorChannel, { tonic: number }>;
  gains: GainFunction[];
  interactions: CrossChannelRule[];
  decay: Record<ModulatorChannel, DecayConfig>;
  homeostasis: Record<ModulatorChannel, HomeostasisConfig>;
}

interface DialController {
  readonly state: Readonly<Record<ModulatorChannel, ModulatorState>>;
  drive(signal: ModulatorDrive): void;
  tick(): void;
  registerGain(gain: GainFunction): void;
}
```

### Constants

```typescript
const CHANNELS: readonly ModulatorChannel[] = [
  'dopamine', 'norepinephrine', 'acetylcholine', 'serotonin',
] as const;
```

### Factories

```typescript
// Main factory
function createDialController(config: DialConfig): DialController

// Default configuration
function createDefaultDialConfig(): DialConfig

// Cross-channel interaction rules
function daNEReciprocal(): CrossChannelRule     // DA suppresses NE
function ne5HTAntagonism(): CrossChannelRule     // NE suppresses 5-HT
function da5HTOpponency(): CrossChannelRule      // DA suppresses 5-HT

// Gain functions (bridge to other patterns)
function dopamineToPandemoniumTemperature(
  setTemp: (t: number) => void, min: number, max: number
): GainFunction

function norepinephrineToPrecisionGain(
  setGain: (g: number) => void, min: number, max: number
): GainFunction

function acetylcholineToLearningRate(
  setLR: (lr: number) => void, min: number, max: number
): GainFunction

function serotoninToTemporalWindow(
  setWindow: (w: number) => void, min: number, max: number
): GainFunction
```

### Default Configuration

| Channel | Tonic | Phasic Decay Rate | Decay Threshold | Homeostatic Set-Point | Homeostatic Rate |
|---------|-------|-------------------|-----------------|-----------------------|------------------|
| Dopamine | 0.5 | 0.8 | 0.01 | 0.5 | 0.1 |
| Norepinephrine | 0.4 | 0.7 | 0.01 | 0.4 | 0.1 |
| Acetylcholine | 0.5 | 0.85 | 0.01 | 0.5 | 0.1 |
| Serotonin | 0.6 | 0.9 | 0.01 | 0.6 | 0.1 |

### Tick Cycle (Order Matters)

1. **Apply drives:** Pending `ModulatorDrive` signals are applied -- tonic drives shift the baseline, phasic drives produce a transient burst.
2. **Cross-channel interactions:** Each `CrossChannelRule` reads the source channel's effective level and generates a drive on the target channel. Single pass, no cascading.
3. **Homeostatic drift:** Each channel's tonic level drifts toward its set-point by `rate * (setPoint - tonic)`.
4. **Phasic decay:** Each channel's phasic component is multiplied by its `decay.rate`. Values below `decay.threshold` snap to zero.
5. **Apply gains:** All registered `GainFunction`s fire, reading the effective level and pushing it to their target parameter.

### Cross-Channel Interaction Rules

| Rule | Effect | Biological Basis |
|------|--------|-----------------|
| `daNEReciprocal()` | High DA suppresses NE | VTA-LC inhibitory projection |
| `ne5HTAntagonism()` | High NE suppresses 5-HT | LC-DRN antagonism |
| `da5HTOpponency()` | High DA suppresses 5-HT | DA-5-HT opponent process |

### Gain Function Mappings

| Function | Channel | Target | Mapping |
|----------|---------|--------|---------|
| `dopamineToPandemoniumTemperature` | DA | Softmax temperature | `min + effective * (max - min)` |
| `norepinephrineToPrecisionGain` | NE | Prediction error gain | `min + effective * (max - min)` |
| `acetylcholineToLearningRate` | ACh | Hebbian learning rate | `min + effective * (max - min)` |
| `serotoninToTemporalWindow` | 5-HT | Replay time horizon | `min + effective * (max - min)` |

All gain functions use linear interpolation between `min` and `max` based on the channel's effective level.

### Usage Example

```typescript
import {
  createDialController,
  createDefaultDialConfig,
  daNEReciprocal,
  dopamineToPandemoniumTemperature,
} from 'neuro-patterns';

let temperature = 1.0;
const config = createDefaultDialConfig();
config.interactions.push(daNEReciprocal());
config.gains.push(
  dopamineToPandemoniumTemperature((t) => { temperature = t; }, 0.1, 2.0)
);

const dial = createDialController(config);

// Reward signal: phasic DA burst
dial.drive({ channel: 'dopamine', magnitude: 0.8, mode: 'phasic', source: 'reward' });
dial.tick();

console.log(dial.state.dopamine.effective); // elevated DA
console.log(temperature);                    // shifted toward exploit (lower temp)
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| DA to temperature | Pandemonium Engine | `dopamineToPandemoniumTemperature()` |
| NE to precision | Predictive Loop | `norepinephrineToPrecisionGain()` |
| ACh to learning rate | Adaptive Repertoire | `acetylcholineToLearningRate()` |
| 5-HT to time horizon | Memory Consolidation | `serotoninToTemporalWindow()` |
| Drives from Observer | Observer | Modulation signals become `ModulatorDrive`s |
| Drives from Transducer | Afferent Transducer | Appraisal dimensions produce channel-specific drives |
| Bidirectional with Transducer | Afferent Transducer | `attentionGainForDimension()` creates coupled gain hooks |

### Consequences

**Benefits:**
- Changes system behavior globally without pattern-specific logic
- Tonic/phasic duality captures both mood (slow) and surprise (fast) dynamics
- Cross-channel rules model real neuromodulatory opponent processes
- Homeostasis provides automatic return to baseline (resilience)

**Liabilities:**
- Four channels may not capture all relevant modulation dimensions
- Tick ordering creates implicit priority (drives before decay before gains)
- Cross-channel interactions are single-pass (no cascading effects within one tick)
- Parameter tuning (decay rates, homeostatic set-points) is domain-specific

---

## 9. Narrative Self Aggregator

**Source:** `packages/neuro-patterns/src/lib/narrative-self.ts`

### Intent

Construct a revisable narrative identity from memory traces through mechanical editorial processes -- segmentation, selection, and coherence evaluation -- without a centralized narrator.

### Neuroanatomical Grounding

Maps to hippocampal event segmentation (Baldassano et al. 2017), Default Mode Network narrative construction (Hassabis & Maguire 2007), and schema-consistent memory reconstruction (Bartlett 1932). Realizes Dennett's Multiple Drafts model (1991) as a software pattern -- the "self" is not a thing but a narrative trajectory produced by editorial strategies operating on the same trace stream.

### Types

```typescript
interface Episode<T> {
  readonly id: string;
  content: T;
  startTime: number;
  endTime: number;
  salience: number;              // mutable via editorial
  sources: readonly number[];    // original trace timestamps
  tags: readonly string[];
}

interface SegmentationStrategy<T> {
  segment(traces: readonly Trace<T>[]): Episode<T>[];
}

interface EditorialStrategy<T> {
  compose(episodes: Episode<T>[]): Episode<T>[];
}

interface NarrativeState<T> {
  readonly trajectory: readonly Episode<T>[];
  readonly totalSalience: number;
  readonly coherence: number;
  readonly reconstructedAt: number;
}

interface CoherenceMetric<T> {
  score(a: Episode<T>, b: Episode<T>): number;  // [0, 1]
}

interface NarrativeSelfConfig<T> {
  traceSource: () => readonly Trace<T>[];
  segmentation: SegmentationStrategy<T>;
  editorial: EditorialStrategy<T>;
  coherence: CoherenceMetric<T>;
}

interface NarrativeSelf<T> {
  reconstruct(): NarrativeState<T>;
  readonly currentState: NarrativeState<T> | null;
  readonly strategy: EditorialStrategy<T>;
}
```

### Factories

```typescript
// Main factory
function createNarrativeSelf<T>(config: NarrativeSelfConfig<T>): NarrativeSelf<T>

// Segmentation strategies
function temporalSegmentation<T>(
  maxGap: number,
  aggregate: (contents: T[]) => T
): SegmentationStrategy<T>

function salienceSegmentation<T>(
  threshold: number,
  aggregate: (contents: T[]) => T
): SegmentationStrategy<T>

// Editorial strategies
function recencyEditorial<T>(decayRate: number): EditorialStrategy<T>
function coherenceEditorial<T>(
  metric: CoherenceMetric<T>,
  suppressionRate: number
): EditorialStrategy<T>

// Coherence metric
function tagCoherence<T>(): CoherenceMetric<T>

// Composition bridges
function narrativeAsSelfReport<T>(
  narrative: NarrativeSelf<T>,
  source?: string
): SelfReport<number> | null

function narrativeAsConsolidationTarget<T>(
  config: NarrativeConsolidationConfig<T>
): { consolidate(batch: T[]): void }
```

### Segmentation Strategies

| Strategy | Boundary Detection | Use When |
|----------|-------------------|----------|
| `temporalSegmentation(maxGap, aggregate)` | Split when time gap between consecutive traces exceeds `maxGap` | Episodes defined by temporal proximity (sessions, conversations) |
| `salienceSegmentation(threshold, aggregate)` | Split at traces whose priority >= `threshold` | Episodes defined by importance (significant events as boundaries) |

Both strategies aggregate trace contents within an episode using the provided `aggregate` function.

### Editorial Strategies

| Strategy | Effect | Use When |
|----------|--------|----------|
| `recencyEditorial(decayRate)` | Exponentially decay salience by distance from latest episode | Recent events should dominate the narrative |
| `coherenceEditorial(metric, suppressionRate)` | Suppress episodes with low coherence to their neighbors | Narrative consistency matters (remove outlier episodes) |

### Coherence Metrics

| Metric | Method |
|--------|--------|
| `tagCoherence()` | Jaccard similarity of episode tag sets |

### Reconstruction Pipeline

1. **Read:** Fetch current traces from `traceSource()`.
2. **Segment:** Apply segmentation strategy to cut traces into episodes at detected boundaries.
3. **Edit:** Apply editorial strategy to select, reorder, and reweight episodes.
4. **Score:** Compute average pairwise coherence across the trajectory using the coherence metric.
5. **Return:** A new `NarrativeState` snapshot with the trajectory, total salience, coherence score, and timestamp.

### Usage Example

```typescript
import {
  createNarrativeSelf,
  temporalSegmentation,
  recencyEditorial,
  tagCoherence,
  narrativeAsSelfReport,
} from 'neuro-patterns';

const narrative = createNarrativeSelf({
  traceSource: () => buffer.traces(),
  segmentation: temporalSegmentation(
    100, // max gap between traces in same episode
    (contents) => contents[contents.length - 1], // use latest
  ),
  editorial: recencyEditorial(0.9),
  coherence: tagCoherence(),
});

const state = narrative.reconstruct();
console.log(state.trajectory.length, state.coherence);

// Feed coherence into Observer as self-report
const report = narrativeAsSelfReport(narrative);
if (report) observer.collectReport(report);
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| `narrativeAsSelfReport()` | Observer | Coherence score becomes a self-report (confabulation detection) |
| `narrativeAsConsolidationTarget()` | Memory Consolidation | Reconstruction triggers during offline replay cycles |
| Episode boundaries | Repertoire of Counterfactuals | `narrativeBranchGenerator()` creates scenarios at episode boundaries |
| Trace source | Memory Consolidation | Typically reads from the consolidation buffer |

### Consequences

**Benefits:**
- Multiple NarrativeSelves can operate on the same trace stream with different strategies (Multiple Drafts)
- Narrative is always revisable -- new traces or different editorial strategies produce different stories
- Coherence metric quantifies narrative consistency, enabling automated confabulation detection

**Liabilities:**
- Segmentation quality depends on trace timestamp regularity
- Editorial strategies can suppress important but incoherent episodes
- No ground truth -- narrative coherence is internal consistency, not factual accuracy

---

## 10. Repertoire of Counterfactuals

**Source:** `packages/neuro-patterns/src/lib/counterfactual-engine.ts`

### Intent

Enable decoupled modal reasoning by generating hypothetical scenarios, simulating their consequences without updating the world model, and ranking outcomes by contrastive value.

### Neuroanatomical Grounding

Maps to Pearl's causal inference framework (2009), hippocampal preplay (Dragoi & Tonegawa 2011), and model-based reinforcement learning in prefrontal cortex (Daw et al. 2005). The key invariant -- simulate without update -- corresponds to the distinction between hippocampal replay (which can update) and prefrontal simulation (which evaluates without committing).

### Types

```typescript
interface Intervention<T> {
  readonly variable: string;
  apply(actual: T): T;    // Pearl's do(X=x) operator
}

interface Scenario<T> {
  readonly actual: T;
  readonly interventions: readonly Intervention<T>[];
  readonly hypothetical: T;   // result of applying interventions
  readonly source: string;
}

interface DecoupledSimulator<T> {
  simulate(hypothetical: T): T;  // predict without update
}

interface ScenarioGenerator<T> {
  generate(actual: T, context: GenerationContext<T>): Scenario<T>[];
}

interface ContrastiveEvaluator<T> {
  contrast(simulated: T, actual: T): number;
}

interface GenerationContext<T> {
  readonly recentErrors: readonly number[];
  readonly recentDivergences: readonly number[];
  readonly narrativeEpisodes: readonly Episode<T>[];
  readonly explorationBreadth: number;
}

interface CounterfactualOutcome<T> {
  readonly scenario: Scenario<T>;
  readonly simulatedOutcome: T;
  readonly actualOutcome: T;
  readonly contrastiveValue: number;
}

interface CounterfactualEngineConfig<T> {
  readonly simulator: DecoupledSimulator<T>;
  readonly generators: readonly ScenarioGenerator<T>[];
  readonly evaluator: ContrastiveEvaluator<T>;
  readonly maxScenarios: number;
}

interface CounterfactualEngine<T> {
  evaluate(actual: T, context: GenerationContext<T>): CounterfactualOutcome<T>[];
}
```

### Factories

```typescript
// Main factory
function createCounterfactualEngine<T>(
  config: CounterfactualEngineConfig<T>
): CounterfactualEngine<T>

// Composition bridge: Predictive Loop layer as simulator
function predictiveLayerAsSimulator<T>(
  layer: PredictiveLayer<T>
): DecoupledSimulator<T>

// Scenario generators
function errorDrivenGenerator<T>(
  makeIntervention: (actual: T, errorIdx: number) => Intervention<T>,
  topK?: number
): ScenarioGenerator<T>

function narrativeBranchGenerator<T>(
  branchAt: (actual: T, episode: Episode<T>) => Intervention<T>
): ScenarioGenerator<T>

function stochasticGenerator<T>(
  perturb: (actual: T, breadth: number) => Intervention<T>,
  count: number
): ScenarioGenerator<T>

// Evaluator
function absoluteContrast(): ContrastiveEvaluator<number>

// Composition bridge: outcomes to memory traces
function outcomesAsTraces<T>(
  outcomes: readonly CounterfactualOutcome<T>[],
  scaleFactor: number
): Trace<T>[]
```

### Scenario Generators

| Generator | Input | Output | Use When |
|-----------|-------|--------|----------|
| `errorDrivenGenerator(makeIntervention, topK?)` | Recent errors from context | Scenarios addressing highest-magnitude errors | Focused problem-solving (what if I fixed this error?) |
| `narrativeBranchGenerator(branchAt)` | Narrative episodes from context | One scenario per episode boundary | Exploring alternative histories (what if this event went differently?) |
| `stochasticGenerator(perturb, count)` | Exploration breadth from context | `count` random perturbation scenarios | Broad exploration (what if things were slightly different?) |

### Evaluation Pipeline

1. **Generate:** All generators produce scenarios from `(actual, context)`.
2. **Merge:** Scenario arrays are concatenated.
3. **Simulate:** Each scenario's hypothetical is passed through the `DecoupledSimulator`. The simulator calls `predict()` but never `update()`, preserving model integrity.
4. **Contrast:** The `ContrastiveEvaluator` scores each outcome against the actual.
5. **Sort:** Outcomes are ranked by contrastive value (highest first).
6. **Truncate:** Results are capped at `maxScenarios`.

### The Decoupling Invariant

The critical design constraint: the simulator must never update the world model. `predictiveLayerAsSimulator()` enforces this by only calling the layer's `predict()` method, never `update()`. This means counterfactual reasoning cannot contaminate consolidated knowledge -- you can imagine moving the chess piece without disturbing the board.

### Usage Example

```typescript
import {
  createCounterfactualEngine,
  predictiveLayerAsSimulator,
  errorDrivenGenerator,
  absoluteContrast,
  outcomesAsTraces,
} from 'neuro-patterns';

const engine = createCounterfactualEngine<number>({
  simulator: predictiveLayerAsSimulator(topLayer),
  generators: [
    errorDrivenGenerator(
      (actual, errorIdx) => ({
        variable: `error-${errorIdx}`,
        apply: (a) => a + (errorIdx + 1) * 0.1,
      }),
      3, // top 3 errors
    ),
  ],
  evaluator: absoluteContrast(),
  maxScenarios: 10,
});

const outcomes = engine.evaluate(currentState, {
  recentErrors: [0.8, 0.3, 0.5],
  recentDivergences: [],
  narrativeEpisodes: [],
  explorationBreadth: 0.5,
});

// Feed high-contrastive outcomes into memory
const traces = outcomesAsTraces(outcomes, 1.0);
traces.forEach((t) => buffer.encode(t.content, t.priority));
```

### Composition Seams

| Seam | Source/Target | Mechanism |
|------|-------------|-----------|
| `predictiveLayerAsSimulator()` | From Predictive Loop | Reuses trained layers as decoupled simulators |
| `outcomesAsTraces()` | To Memory Consolidation | High-contrastive outcomes become prioritized traces |
| `recentErrors` in context | From Observer | Divergence magnitudes drive error-based scenario generation |
| `narrativeEpisodes` in context | From Narrative Self | Episode boundaries as branch points for alternative histories |
| `explorationBreadth` in context | From Neuromodulatory Dial | DA level modulates how many stochastic scenarios are generated |

### Consequences

**Benefits:**
- Decoupled simulation preserves world model integrity
- Multiple generator types enable focused, narrative, and exploratory reasoning simultaneously
- Contrastive ranking surfaces the most informative alternatives
- Feeds back into memory to consolidate the most valuable hypotheticals

**Liabilities:**
- Simulator fidelity limits the quality of counterfactual reasoning
- `maxScenarios` budget may truncate important alternatives
- Generation context must be populated from other patterns (requires composition)

---

## 11. Intentional Stance Adapter

**Source:** `packages/neuro-patterns/src/lib/intentional-stance.ts`

### Intent

Attribute beliefs, desires, and intentions to any subsystem from its observed behavior, enabling prediction via the rationality assumption. When predictions fail, mechanically demote through Dennett's stance hierarchy.

### Neuroanatomical Grounding

Maps to Theory of Mind in the temporo-parietal junction (Saxe & Kanwisher 2003), the BDI (Belief-Desire-Intention) agent architecture (Bratman 1987; Rao & Georgeff 1995), and Dennett's intentional stance (1987). The stance demotion mechanism corresponds to the shift from mentalizing to mechanistic reasoning when a system's behavior becomes unpredictable.

### Types

```typescript
type StanceLevel = 'physical' | 'design' | 'intentional';

interface Belief<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly confidence: number;
}

interface Desire<T> {
  readonly content: T;
  readonly inferredAt: number;
  readonly strength: number;
}

interface StancePrediction<T> {
  readonly prediction: T;
  readonly stance: StanceLevel;
  readonly confidence: number;
}

interface BehaviorTap<T> {
  readonly observe: () => T;   // read-only, no side effects
}

interface BeliefInferenceStrategy<T> {
  infer(observation: T): Belief<T>;
}

interface DesireInferenceStrategy<T> {
  infer(observation: T): Desire<T>;
}

interface Rationalizer<T> {
  predict(belief: Belief<T>, desire: Desire<T>): StancePrediction<T>;
}

interface InterpretResult<T> {
  readonly belief: Belief<T>;
  readonly desire: Desire<T>;
  readonly prediction: StancePrediction<T>;
}

interface IntentionalStanceConfig<T> {
  readonly tap: BehaviorTap<T>;
  readonly beliefStrategy: BeliefInferenceStrategy<T>;
  readonly desireStrategy: DesireInferenceStrategy<T>;
  readonly rationalizer: Rationalizer<T>;
  readonly accuracy: (predicted: T, actual: T) => number;
  readonly demotionThreshold: number;
  readonly windowSize: number;
}

interface IntentionalStanceAdapter<T> {
  interpret(): InterpretResult<T>;
  scorePrediction(actual: T): number;
  currentStance(): StanceLevel;
  lastAccuracy(): number;
}
```

### Factories

```typescript
// Main factory
function createIntentionalStanceAdapter<T>(
  config: IntentionalStanceConfig<T>
): IntentionalStanceAdapter<T>

// Belief strategies
function latestOutputBelief<T>(): BeliefInferenceStrategy<T>
function trendBelief<T>(
  windowSize: number,
  average: (values: T[]) => T
): BeliefInferenceStrategy<T>

// Desire strategies
function directionalDesire<T>(
  direction: (curr: T, prev: T) => number,
  threshold?: number
): DesireInferenceStrategy<T>

function errorMinimizationDesire<T>(
  extractError: (observation: T) => number
): DesireInferenceStrategy<T>

// Rationalizers
function linearRationalizer<T>(
  interpolate: (belief: T, desire: T, step: number) => T,
  step: number
): Rationalizer<T>

// Composition bridge
function stanceAsSelfReport<T>(
  adapter: IntentionalStanceAdapter<T>
): SelfReport<number>
```

### Stance Hierarchy and Demotion

The adapter operates at one of three levels, ordered by sophistication:

| Level | Interpretation | When to Use |
|-------|---------------|-------------|
| `'intentional'` | Attribute beliefs and desires, predict via rationality | System behaves rationally (predictions accurate) |
| `'design'` | Predict from known structure/function | Intentional predictions failing |
| `'physical'` | Predict from physical/causal laws | Design-level predictions also failing |

**Demotion/Promotion rules:**
- Track prediction accuracy over a sliding window of size `windowSize`.
- If the window average falls below `demotionThreshold`: **demote** one level.
- If the window average meets or exceeds `demotionThreshold`: **promote** one level.
- The accuracy window resets after each stance change.

### Interpretation Cycle

1. **Observe:** Call `tap.observe()` to get current behavior (read-only, no side effects).
2. **Infer belief:** Apply belief strategy to the observation.
3. **Infer desire:** Apply desire strategy to the observation.
4. **Predict:** The rationalizer combines belief + desire to produce a prediction tagged with the current stance level.
5. **Store:** The prediction is stored for later scoring via `scorePrediction(actual)`.

### Belief and Desire Strategies

**Belief Strategies:**

| Strategy | Method | Confidence |
|----------|--------|------------|
| `latestOutputBelief()` | Observation IS the belief (identity) | Always 1.0 |
| `trendBelief(windowSize, average)` | Sliding window average of recent observations | `min(observations / windowSize, 1.0)` |

**Desire Strategies:**

| Strategy | Method | Strength |
|----------|--------|----------|
| `directionalDesire(direction, threshold?)` | Infer continuation direction from `(curr, prev)` | Absolute direction value (thresholded if configured) |
| `errorMinimizationDesire(extractError)` | Extract error magnitude as desire to minimize it | Error magnitude |

### Usage Example

```typescript
import {
  createIntentionalStanceAdapter,
  latestOutputBelief,
  errorMinimizationDesire,
  linearRationalizer,
  stanceAsSelfReport,
} from 'neuro-patterns';

const adapter = createIntentionalStanceAdapter<number>({
  tap: { observe: () => getSubsystemOutput() },
  beliefStrategy: latestOutputBelief(),
  desireStrategy: errorMinimizationDesire((obs) => Math.abs(obs - target)),
  rationalizer: linearRationalizer(
    (belief, desire, step) => belief + (desire - belief) * step,
    0.1,
  ),
  accuracy: (predicted, actual) => 1 - Math.abs(predicted - actual),
  demotionThreshold: 0.6,
  windowSize: 5,
});

const result = adapter.interpret();
console.log(result.belief, result.desire, result.prediction);
console.log(adapter.currentStance()); // 'intentional'

// Later, score the prediction
const accuracy = adapter.scorePrediction(actualOutcome);
// If accuracy stays low, stance will demote to 'design', then 'physical'
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| `stanceAsSelfReport()` | Observer | Prediction accuracy as a self-report for divergence detection |
| `BehaviorTap` wraps any pattern | All patterns | Tap can observe Pandemonium outputs, Predictive Loop states, etc. |
| Stance + Counterfactuals | Counterfactual Engine | Adapter can interpret simulated (counterfactual) behavior |

### Consequences

**Benefits:**
- Purely observational -- no side effects on the wrapped subsystem
- Mechanical demotion prevents over-reliance on intentional interpretation when it doesn't work
- Wraps any subsystem (Pandemonium, Predictive Loop, Narrative Self, external systems)
- Stance level itself is informative (how predictable is this subsystem?)

**Liabilities:**
- Rationality assumption may not hold for adversarial or pathological systems
- Belief/desire attribution is always an interpretation, not a fact
- Demotion threshold and window size require tuning
- At the physical stance, belief/desire vocabulary is still used but semantically empty

---

## 12. Afferent Transducer

**Source:** `packages/neuro-patterns/src/lib/afferent-transducer.ts`

### Intent

Translate raw sensory input into pattern-native signals through independent appraisal dimension checks, routing the result to downstream patterns based on appraisal profile rather than content.

### Neuroanatomical Grounding

Maps to Scherer's Component Process Model (2009) for appraisal dimensions, LeDoux's dual-route amygdala processing (1996) for fast/slow pathways, Damasio's somatic marker hypothesis (1994) for valence-guided decision-making, Craig's interoceptive inference (2009) for body-state representation, and Ochsner & Gross (2005) for prefrontal reappraisal interactions.

### Types

```typescript
type AppraisalDimension = 'valence' | 'arousal' | 'novelty' | 'goal-relevance' | 'conflict';

interface TransductionCheck<TRaw> {
  dimension: AppraisalDimension;
  check(input: TRaw): number;   // returns [0, 1]
}

interface AppraisalProfile {
  readonly dimensions: Readonly<Record<AppraisalDimension, number>>;
  readonly salience: number;  // arousal * goal-relevance (clamped to [0, 1])
}

interface SignalDraft {
  profile: AppraisalProfile;
  route: string;      // e.g., 'subcortical', 'cortical'
  latency: number;    // arrival order (ms)
}

interface DraftStrategy {
  draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[];
}

interface AppraisalExpectation<TRaw> {
  expect(context: TRaw): Partial<AppraisalProfile>;
}

interface AppraisalError {
  dimension: AppraisalDimension;
  expected: number;
  actual: number;
  magnitude: number;
}

interface InteractionRule {
  source: AppraisalDimension;
  target: AppraisalDimension;
  interact(sourceValue: number, targetValue: number): number;
}

interface TransductionGainHook {
  dimension: AppraisalDimension;
  gain: number;
}

interface AppraisalSignals {
  drives: ModulatorDrive[];                   // for Neuromodulatory Dial
  salience: number;                           // for Global Workspace
  demonModifiers: Record<string, number>;     // for Pandemonium
  appraisalErrors: AppraisalError[];
}

interface SignalRouter {
  route(drafts: SignalDraft[]): AppraisalSignals;
}

interface AfferentTransducerConfig<TRaw> {
  checks: TransductionCheck<TRaw>[];
  draftStrategy: DraftStrategy;
  router: SignalRouter;
  expectation?: AppraisalExpectation<TRaw>;
  interactions?: InteractionRule[];
  gainHooks?: TransductionGainHook[];
}

interface AfferentTransducer<TRaw> {
  transduce(input: TRaw): AppraisalSignals;
  readonly lastDrafts: readonly SignalDraft[];
}
```

### Constants

```typescript
const APPRAISAL_DIMENSIONS: readonly AppraisalDimension[] = [
  'valence', 'arousal', 'novelty', 'goal-relevance', 'conflict',
] as const;
```

### Factories

```typescript
// Main factory
function createAfferentTransducer<TRaw>(
  config: AfferentTransducerConfig<TRaw>
): AfferentTransducer<TRaw>

// Default signal router
function createDefaultSignalRouter(): SignalRouter

// Draft strategies
function dualRouteDraftStrategy(): DraftStrategy

// Interaction rules (PFC reappraisal)
function goalRelevanceSuppressesArousal(): InteractionRule
function conflictBoostsArousal(): InteractionRule

// Composition bridges
function appraisalAsBroadcast<T>(
  content: T, signals: AppraisalSignals, source: string
): Broadcast<T>

function appraisalModulatedDemon<I, O>(
  demon: Demon<I, O>,
  getModifiers: () => Record<string, number>,
  key: string
): Demon<I, O>

function appraisalToEncodingPriority(signals: AppraisalSignals): number

function draftsAsSelfReport(
  transducer: AfferentTransducer<unknown>
): SelfReport<SignalDraft[]>

function attentionGainForDimension(
  dimensionId: AppraisalDimension,
  channel: ModulatorChannel
): { gainHook: TransductionGainHook; gainFunction: GainFunction }
```

### Transduction Cycle

1. **Check:** Run each `TransductionCheck` independently on the raw input. Each returns a `[0, 1]` value for its dimension. Checks are independent -- no cross-dimensional access.
2. **Gain modulation:** Apply `TransductionGainHook`s from the Neuromodulatory Dial. Each hook multiplies a dimension's value by its gain factor (clamped to [0, 1]).
3. **Interaction rules:** Apply `InteractionRule`s (PFC reappraisal). Each rule reads the source dimension and modifies the target dimension.
4. **Appraisal errors:** If an `AppraisalExpectation` is configured, compare expected vs. actual dimension values. Mismatches become `AppraisalError` entries.
5. **Conflict from errors:** Feed cumulative error magnitudes into the `conflict` dimension.
6. **Draft:** Generate multiple `SignalDraft`s via the `DraftStrategy`. Each draft is a complete appraisal profile tagged with a route and latency.
7. **Route:** The `SignalRouter` converts drafts into `AppraisalSignals` -- drives for the Dial, salience for the Workspace, and demon modifiers for Pandemonium.

### Dual-Route Draft Strategy

Produces exactly two drafts, modeling LeDoux's fast/slow amygdala pathways:

| Route | Latency | Characteristics |
|-------|---------|-----------------|
| `'subcortical'` | 12ms | Arousal boosted x1.3, goal-relevance reduced x0.5 (fast, imprecise, threat-biased) |
| `'cortical'` | 120ms | Goal-relevance boosted x1.3, arousal reduced x0.7 (slow, precise, context-sensitive) |

### Default Signal Router Mapping

| Dimension | Modulator Channel | Drive Magnitude |
|-----------|------------------|-----------------|
| valence | dopamine | `(value - 0.5) * 0.4` |
| arousal | norepinephrine | `(value - 0.5) * 0.4` |
| novelty | acetylcholine | `(value - 0.5) * 0.4` |
| goal-relevance | serotonin | `(value - 0.5) * 0.4` |

Salience is the highest draft's `arousal * goal-relevance` (clamped to [0, 1]).

### Interaction Rules

| Rule | Effect | Biological Basis |
|------|--------|-----------------|
| `goalRelevanceSuppressesArousal()` | Arousal reduced by `(goalRelevance - 0.5) * 0.3` | PFC top-down inhibition of amygdala |
| `conflictBoostsArousal()` | Arousal increased by `(conflict - 0.5) * 0.3` | ACC conflict monitoring activates arousal system |

### Usage Example

```typescript
import {
  createAfferentTransducer,
  dualRouteDraftStrategy,
  createDefaultSignalRouter,
  goalRelevanceSuppressesArousal,
  appraisalAsBroadcast,
  appraisalModulatedDemon,
} from 'neuro-patterns';

const transducer = createAfferentTransducer<SensorData>({
  checks: [
    { dimension: 'valence', check: (data) => data.reward > 0 ? 0.8 : 0.2 },
    { dimension: 'arousal', check: (data) => data.intensity / 100 },
    { dimension: 'novelty', check: (data) => data.surprise },
    { dimension: 'goal-relevance', check: (data) => data.taskRelevance },
    { dimension: 'conflict', check: () => 0 }, // computed from errors
  ],
  draftStrategy: dualRouteDraftStrategy(),
  router: createDefaultSignalRouter(),
  interactions: [goalRelevanceSuppressesArousal()],
});

const signals = transducer.transduce(sensorReading);

// Route to Global Workspace
const broadcast = appraisalAsBroadcast(sensorReading, signals, 'transducer');
workspace.submit(broadcast);

// Modulate Pandemonium demons
const modulatedDemon = appraisalModulatedDemon(
  attackDemon,
  () => signals.demonModifiers,
  'attack',
);
```

### Composition Seams

| Seam | Target Pattern | Mechanism |
|------|---------------|-----------|
| `appraisalAsBroadcast()` | Global Workspace | Salience determines broadcast priority |
| `appraisalModulatedDemon()` | Pandemonium Engine | Demon bid strength scaled by appraisal dimension |
| `appraisalToEncodingPriority()` | Memory Consolidation | Salience as trace priority (emotionally salient events remembered better) |
| `draftsAsSelfReport()` | Observer | Latest appraisal drafts as self-report for divergence detection |
| `attentionGainForDimension()` | Neuromodulatory Dial | Bidirectional: Dial channel modulates transduction gain, transduction output drives Dial |
| `signals.drives` | Neuromodulatory Dial | Direct channel-specific modulator drives |

### Consequences

**Benefits:**
- Independent dimension checks prevent cross-contamination (each inspector stamps independently)
- Dual-route drafts model real fast/slow processing tradeoffs
- Full composition surface: drives to Dial, salience to Workspace, modifiers to Pandemonium, drafts to Observer
- Gain hooks enable top-down attention modulation of sensory processing

**Liabilities:**
- Five appraisal dimensions may not cover all domains (extensibility is limited by the type union)
- Default router mapping is a simplification of actual neurochemical pathways
- Interaction rules are single-pass (no recursive reappraisal within one cycle)
- Raw input must be interpretable by all dimension checks (shared input type constraint)

---

## 13. Composition Map

All 12 patterns compose through explicit bridge functions. The following table shows every validated composition seam in the library.

### Bridge Functions

| Bridge | From | To | Purpose |
|--------|------|----|---------|
| `memberAsDemon()` | Adaptive Repertoire | Pandemonium Engine | Graduate cooperative members into competitive selection |
| `predictiveLayerAsSimulator()` | Predictive Loop | Counterfactual Engine | Reuse trained layers for decoupled simulation |
| `narrativeAsSelfReport()` | Narrative Self | Observer | Coherence as self-report for confabulation detection |
| `narrativeAsConsolidationTarget()` | Narrative Self | Memory Consolidation | Trigger reconstruction during offline replay |
| `stanceAsSelfReport()` | Intentional Stance | Observer | Prediction accuracy as self-report |
| `outcomesAsTraces()` | Counterfactual Engine | Memory Consolidation | High-contrastive outcomes as prioritized traces |
| `appraisalAsBroadcast()` | Afferent Transducer | Global Workspace | Salience-gated broadcast |
| `appraisalModulatedDemon()` | Afferent Transducer | Pandemonium Engine | Appraisal-scaled demon strength |
| `appraisalToEncodingPriority()` | Afferent Transducer | Memory Consolidation | Salience as trace priority |
| `draftsAsSelfReport()` | Afferent Transducer | Observer | Appraisal drafts as self-report |
| `attentionGainForDimension()` | Afferent Transducer | Neuromodulatory Dial | Bidirectional gain coupling |
| `dopamineToPandemoniumTemperature()` | Neuromodulatory Dial | Pandemonium Engine | DA level controls softmax temperature |
| `norepinephrineToPrecisionGain()` | Neuromodulatory Dial | Predictive Loop | NE level controls error precision |
| `acetylcholineToLearningRate()` | Neuromodulatory Dial | Adaptive Repertoire | ACh level controls Hebbian learning rate |
| `serotoninToTemporalWindow()` | Neuromodulatory Dial | Memory Consolidation | 5-HT level controls replay time horizon |
| `daNEReciprocal()` | Dopamine | Norepinephrine | DA suppresses NE (cross-channel) |
| `ne5HTAntagonism()` | Norepinephrine | Serotonin | NE suppresses 5-HT (cross-channel) |
| `da5HTOpponency()` | Dopamine | Serotonin | DA suppresses 5-HT (cross-channel) |

### Full System Topology

```
                    ┌─────────────────────────┐
                    │   Afferent Transducer    │
                    │  (raw input → appraisal) │
                    └────┬───┬───┬───┬───┬────┘
                         │   │   │   │   │
              drives ────┘   │   │   │   └──── drafts as self-report
                  │     salience │   └──── demon modifiers
                  │          │   └──── encoding priority
                  v          v              v                    v
    ┌──────────────────┐  ┌──────────────────┐  ┌─────────────────┐  ┌──────────┐
    │ Neuromodulatory   │  │ Global Workspace  │  │   Pandemonium   │  │ Observer │
    │      Dial         │  │    Broadcast      │  │     Engine      │  │          │
    │ (gain modulation) │  │ (selective share)  │  │ (competition)   │  │ (meta-   │
    └──┬──┬──┬──┬──────┘  └────────┬──────────┘  └───────┬────────┘  │ monitor) │
       │  │  │  │                  │                      │           └─────┬────┘
       │  │  │  │                  │    ┌─────────────────┘                 │
       │  │  │  │                  │    │                                   │
       │  │  │  └── 5-HT ──►  ┌───v────v──────────────┐    ◄── modulation │
       │  │  │                 │ Memory Consolidation   │                   │
       │  │  └── ACh ──►  ┌───│  (buffer & replay)     │                   │
       │  │               │   └───────────┬────────────┘                   │
       │  │               │               │                                │
       │  └── NE ──►  ┌───v───────────────v───┐                           │
       │               │   Predictive Loop     │    ◄── self-reports ──────┘
       └── DA ──►  ┌───│ (predict & correct)   │
                   │   └───────────┬───────────┘
                   │               │
              ┌────v───────────────v────────┐
              │    Adaptive Repertoire       │──── memberAsDemon() ──► Pandemonium
              │  (cooperative ensemble)      │
              └────────────────────────────-─┘

              ┌────────────────────────────-─┐
              │  Narrative Self Aggregator    │──── self-report ──► Observer
              │  (episodic → narrative)       │──── consolidation target ──► Memory
              └──────────────┬──────────────-┘
                             │
              ┌──────────────v──────────────-┐
              │  Repertoire of Counterfactuals│──── outcomes as traces ──► Memory
              │  (decoupled modal reasoning)  │◄── simulator from Predictive Loop
              └──────────────┬──────────────-┘
                             │
              ┌──────────────v──────────────-┐
              │  Intentional Stance Adapter   │──── self-report ──► Observer
              │  (belief-desire attribution)  │◄── tap wraps any subsystem
              └─────────────────────────────-┘
```

### Architectural Invariants

1. **No pattern imports another pattern's internal state** -- composition is always through explicit bridge functions or shared type interfaces.
2. **All bridge functions are pure or observational** -- they never mutate the source pattern's state.
3. **The `<T>` generic flows end-to-end** -- the same type parameter threads through Predictive Loop, Counterfactual Engine, Memory Consolidation, and Narrative Self.
4. **The Observer has no privileged access** -- it compares self-reports against observations using the same divergence strategies as any other consumer.
5. **The Dial modulates but never decides** -- gain functions change parameters, never content.
