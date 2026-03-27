# Proposal: Rename `@celom/cognitive-loop` API to Mind Metaphor

## Problem

The cognitive-loop package's public API uses technically precise but academically heavy names — `CognitiveLoop`, `CognitiveTopology`, `TopologyBuilder`, `TickTrace`. These require neuroscience literacy to parse. A newcomer has to understand what a "topology" is before they can wire a loop, and what a "tick trace" is before they can inspect a cycle.

## Proposal

Replace the API surface with a **Mind metaphor** — accessible cognitive vocabulary that communicates functional role without requiring neuroscience background. The neuroscience stays in the pattern implementations (`@celom/neuro-patterns`); the orchestration layer speaks in terms of cognitive functions.

> **Design principle:** The Mind metaphor is an *intentional-stance description* of a *design-stance system*. Names at the orchestration layer describe **compositional role** — what each faculty *does* in the architecture — not subjective experience. The mechanistic implementations live in `@celom/neuro-patterns` and retain their neuroscience names. The `DomainAdapter` is the system's body — its sensorimotor boundary with the world — and the evaluation faculty assesses inputs in terms of that body's concerns.

**Before:**
```ts
const topology = createTopology(adapter)
  .withTransducer(transducer)
  .withPrediction(hierarchy)
  .withCompetition(pandemonium)
  .withWorkspace(workspace)
  .withDial(dial)
  .withObserver(observer)
  .withNarrative(narrativeSelf)
  .withConsolidation(consolidation)
  .withCounterfactuals(counterfactuals)
  .withIntentionalStance(intentionalStance)
  .withRepertoire(repertoire)
  .build();

const loop = createCognitiveLoop(topology);
const trace = loop.tick();
```

**After:**
```ts
const circuit = wireCircuit(adapter)
  .withEvaluation(transducer)
  .withExpectation(hierarchy)
  .withCompetition(demons)
  .withAttention(workspace)
  .withModulation(dial)
  .withMonitoring(observer)
  .withNarrative(self)
  .withMemory(consolidation)
  .withSimulation(counterfactuals)
  .withMentalModel(stance)
  .withSkills(repertoire)
  .build();

const mind = createMind(circuit);
const trace: StepTrace<T> = mind.step();
mind.run(10);
```

---

## Rename Map

### Core Engine (`cognitive-loop.ts` → `mind.ts`)

| Current | Proposed |
|---------|----------|
| `CognitiveLoop<T>` | `Mind<T>` |
| `.tick()` | `.step()` |
| `.run(n)` | `.run(n)` *(unchanged)* |
| `.tickCount` | `.stepCount` |
| `.topology` | `.circuit` |
| `createCognitiveLoop()` | `createMind()` |

### Wiring (`topology.ts` → `circuit.ts`)

| Current | Proposed |
|---------|----------|
| `CognitiveTopology<T>` | `Circuit<T>` |
| `TopologyBuilder<T>` | `CircuitBuilder<T>` |
| `createTopology()` | `wireCircuit()` |

### Faculties (circuit slots)

| Current Field | Proposed Field | Builder Method | Intuition |
|---------------|----------------|----------------|-----------|
| `adapter` | `adapter` *(unchanged)* | *(required param)* | Domain boundary — senses + acts |
| `transducer` | `evaluation` | `.withEvaluation()` | Evaluative boundary — raw input to appraised signals |
| `predictiveHierarchy` | `expectation` | `.withExpectation()` | What do I expect to happen? |
| `pandemonium` | `competition` | `.withCompetition()` | Parallel processes bidding for selection |
| `workspace` | `attention` | `.withAttention()` | What gets broadcast to the whole mind |
| `dial` | `modulation` | `.withModulation()` | Cross-cutting parameter modulation |
| `observer` | `monitoring` | `.withMonitoring()` | Divergence detection — am I being consistent? |
| `narrativeSelf` | `narrative` | `.withNarrative()` | Ongoing editorial construction of identity |
| `consolidationLoop` | `memory` | `.withMemory()` | What's worth remembering? |
| `counterfactualEngine` | `simulation` | `.withSimulation()` | Decoupled what-if reasoning |
| `intentionalStance` | `mentalModel` | `.withMentalModel()` | Attributing beliefs and desires to predict behavior |
| `repertoire` | `skills` | `.withSkills()` | Cooperative ensemble of behavioral strategies |
| `onTick` | `onStep` | `.withOnStep()` | Callback after each step |

### Boundary (`domain-adapter.ts` — file stays)

| Current | Proposed |
|---------|----------|
| `DomainAdapter<T>` | `DomainAdapter<T>` *(unchanged)* |
| `.perceive()` | `.sense()` |
| `.act()` | `.act()` *(unchanged)* |

### Trace (`tick-trace.ts` → `step-trace.ts`)

| Current | Proposed |
|---------|----------|
| `TickTrace<T>` | `StepTrace<T>` |
| `.tickNumber` | `.stepIndex` |
| `.signals` | `.signals` *(unchanged)* |

All other `StepTrace<T>` fields stay unchanged — `percept`, `appraisal`, `prediction`, `predictionErrors`, `modulatorState`, `competitionTrace`, `broadcast`, `counterfactuals`, `divergences`, `narrativeState`, `action`, `durationMs`, `timestamp`.

### Signals (`signal.ts` — file stays)

| Current | Proposed |
|---------|----------|
| `Signal<T>` | `Signal<T>` *(unchanged)* |
| `SignalBus<T>` | `SignalBus<T>` *(unchanged)* |
| `CycleStage` | `Phase` |
| `createSignalBus()` | `createSignalBus()` *(unchanged)* |

### Phases (the 11-stage cycle)

| Current | Proposed |
|---------|----------|
| `perceive` | `sense` |
| `predict` | `expect` |
| `surprise` | `surprise` *(unchanged)* |
| `modulate` | `modulate` *(unchanged)* |
| `compete` | `compete` *(unchanged)* |
| `broadcast` | `broadcast` *(unchanged)* |
| `deliberate` | `deliberate` *(unchanged)* |
| `observe` | `monitor` |
| `narrate` | `narrate` *(unchanged)* |
| `act` | `act` *(unchanged)* |
| `consolidate` | `consolidate` *(unchanged)* |

### Knockout (`ablation.ts` → `knockout.ts`)

| Current | Proposed |
|---------|----------|
| `ALL_SLOTS` | `ALL_FACULTIES` |
| `PatternSlot` | `Faculty` |
| `PatternFactories<T>` | `FacultyFactories<T>` |
| `AblationConfig` | `KnockoutConfig` |
| `AblationMetrics` | `KnockoutMetrics` |
| `AblationResult` | `KnockoutResult` |
| `AblationComparison` | `KnockoutComparison` |
| `AblationStudy` | `KnockoutStudy` |
| `runAblationStudy()` | `runKnockoutStudy()` |

`KnockoutConfig.adapter` stays unchanged.

### Noop Defaults (`defaults.ts` — file stays)

| Current | Proposed |
|---------|----------|
| `noopTransducer()` | `noopEvaluation()` |
| `noopPredictiveHierarchy()` | `noopExpectation()` |
| `noopPandemonium()` | `noopCompetition()` |
| `noopDialController()` | `noopModulation()` |
| `noopObserver()` | `noopMonitoring()` |
| `noopNarrativeSelf()` | `noopNarrative()` |
| `noopConsolidationLoop()` | `noopMemory()` |
| `noopCounterfactualEngine()` | `noopSimulation()` |
| `noopIntentionalStance()` | `noopMentalModel()` |
| `noopRepertoire()` | `noopSkills()` |

---

## Consensus Notes

This rename map was developed through a three-agent consensus process (Damasio, Dennett, Deutsch). The initial proposal went through three rounds of cross-agent review with active discussion, producing four amendments ratified unanimously or by 2-1 majority.

### Original design decisions (Rounds 1-5):

- **`createMind()` over `awakenMind()`** — "awaken" implies a pre-existing subject brought to consciousness; "create" is honest about construction.
- **`competition` over `urges`** — preserves the Pandemonium architecture's defining feature: independent parallel competition with no central arbiter.
- **`simulation` over `imagination`/`whatIf`** — "simulation" is the cognitive-science term of art (constructive episodic simulation), communicates decoupled execution, and maintains noun consistency with other faculty names.
- **`mentalModel` over `empathy`/`perspective`/`intention`** — captures the full scope: belief attribution, desire inference, rationalization, and stance demotion. "Empathy" conflated prediction with affect; "intention" dropped belief attribution; "perspective" lost the model-construction aspect.
- **`skills` over `habits`** — habits implies automaticity, opposite of the Adaptive Repertoire's cooperative error-correction through diversity.
- **`modulation` over `mood`** — the literal mechanistic term for what the dial performs: neuromodulatory parameter adjustment.
- **`DomainAdapter` kept** — "Embodiment" and "Body" were both rejected as either too abstract or too literal for an interface that may wrap a stock market, chat system, or game world.
- **`Signal`/`SignalBus` kept** — already clear programming terms that needed no folk-psychological replacement.
- **`broadcast` phase kept** — directly names the Global Workspace mechanism (one-to-many dissemination); "attend" collided with the `attention` faculty name.
- **`knockout` over `ablation`/`benchmark`** — "ablation" is neuroscience jargon; "benchmark" measures absolute performance, not contribution-by-removal. "Knockout" (from genetics: disable one gene, observe what breaks) captures the exact experimental logic and is widely understood.

### Amendments from review (2026-03-27):

- **`evaluation` over `sensor`** (2-1: Damasio, Deutsch for; Dennett preferred `valuation`) — The Afferent Transducer performs dimensional evaluation (valence, arousal, goal-relevance, novelty, coping potential), not passive sensing. These are amygdala/insula/OFC operations, not sensory cortex. "Sensor" maps to the wrong brain region and the wrong function. "Evaluation" is a process noun (no agent implied), captures multi-dimensional assessment, and explains why the faculty has prediction errors, interaction rules, and gain hooks. `evaluator` rejected as agentive (-or suffix implies a homunculus); `valuation` rejected as too narrow (emphasizes value over arousal/novelty); `appraisal` rejected to preserve the earlier consensus against homuncular connotations at the orchestration level.
- **`monitoring` over `introspection`** (3-0) — Pattern #6 (Heterophenomenological Observer) was specifically designed to perform third-person divergence detection, NOT first-person privileged access. "Introspection" imports exactly the Cartesian self-knowledge assumption the pattern rejects. The Observer collects two independent data streams (self-reports and observations) and detects divergences — this is monitoring, not introspection. The anterior insula and dorsal ACC perform salience-network monitoring, which is accurately described by the term.
- **`surprise` kept over `notice`** (3-0) — "Surprise" is the established term for prediction error in predictive processing (Friston, Seth, Clark). It is hard-to-vary: it specifically names the quantifiable discrepancy between prediction and observation. "Notice" is folk-psychological and vague — it implies a noticer (homuncular), erases the computational meaning, and could describe any form of passive detection. The asymmetric directionality of "surprise" (the world surprised the model) is precisely correct.
- **`consolidate` kept over `recall`** (3-0) — Consolidation and recall are opposite operations. Consolidation transfers traces from fast buffer to slow storage through selective replay. Recall retrieves stored knowledge. The phase performs consolidation, not recall. Renaming it `recall` factually misdescribes the operation. "Consolidate" is no harder than "modulate" or "deliberate" and pairs naturally with the `memory` faculty: the memory faculty consolidates.

### Faculty/Phase consistency (updated):

Faculties are nouns naming capacities; phases are their verb forms: evaluation/evaluate, competition/compete, monitoring/monitor, narrative/narrate, modulation/modulate, memory/consolidate, expectation/expect.

### Documentation requirements (3-0):

> **Anti-Cartesian note** (required on `Mind<T>` JSDoc): `Mind` is an intentional-stance label for the cognitive-loop orchestrator. A Mind is a mechanical circuit described in folk-psychological vocabulary for accessibility — it names a process, not a unified subject. There is no place in the circuit where signals converge into a single experience.

> **Embodiment note** (required in README): The `DomainAdapter` serves the role of the body in embodied cognition frameworks. The evaluation faculty assesses inputs relative to the adapter's concerns (survival, goal-relevance, homeostatic regulation). The adapter-evaluation-modulation cycle implements the somatic marker hypothesis: bodily states (via the adapter) influence evaluation, which shapes modulation, competition, attention, and action.

> **Phase sequence note** (required in README): Phases are engineering stages of the processing cycle, not stages of conscious experience. In biological systems, many of these operations occur in parallel. The sequential ordering is an implementation choice, not a theoretical necessity.

---

## Scope

### What changes
- `@celom/cognitive-loop` public API: types, interfaces, functions, constants, select file names
- All consumer code in `demo-forager`, `demo-viz`, `demo-vigil`

### What does NOT change
- `@celom/neuro-patterns` types (`Pandemonium`, `AfferentTransducer`, `PredictiveHierarchy`, etc.) — these are the theory layer and keep their neuroscience names
- The `@celom/cognitive-loop` package name itself
- `DomainAdapter<T>` type and file
- `Signal<T>`, `SignalBus<T>` types and file

---

## Affected Files

### Core package
| File | Change |
|------|--------|
| `cognitive-loop/src/lib/cognitive-loop.ts` | Rename → `mind.ts`, rewrite |
| `cognitive-loop/src/lib/topology.ts` | Rename → `circuit.ts`, rewrite |
| `cognitive-loop/src/lib/domain-adapter.ts` | Update `.perceive()` → `.sense()` |
| `cognitive-loop/src/lib/tick-trace.ts` | Rename → `step-trace.ts`, rewrite |
| `cognitive-loop/src/lib/signal.ts` | Update `CycleStage` → `Phase` |
| `cognitive-loop/src/lib/defaults.ts` | Rename exports |
| `cognitive-loop/src/lib/ablation.ts` | Rename → `knockout.ts`, rewrite |
| `cognitive-loop/src/lib/cognitive-loop.spec.ts` | Rename → `mind.spec.ts`, rewrite |
| `cognitive-loop/src/lib/ablation.spec.ts` | Rename → `knockout.spec.ts`, rewrite |
| `cognitive-loop/src/index.ts` | Update barrel paths |

### demo-forager
`domain/topology.ts`, `domain/adapter.ts`, `hooks/useSimulation.ts`, `components/CognitiveRing.tsx`, `components/AblationBar.tsx`, `components/NarrativePanel.tsx`, `components/WorldPanel.tsx`, `components/BodyPanel.tsx`

Consumer-specific renames: `ForagerLoop` → `ForagerMind`, `createForagerLoop()` → `createForagerMind()`, `.loop` field → `.mind` field.

### demo-viz
`hooks/use-cognitive-loop.ts`, `hooks/use-market-pulse.ts`, `hooks/use-ablation-study.ts`, `components/cognitive-loop/signal-bus-viz.tsx`, `components/cognitive-loop/pipeline-flow.tsx`, `components/ablation/trace-detail.tsx`, `components/ablation/comparison-table.tsx`

### demo-vigil
`pipeline/create-monitor.ts`, `app/use-monitor.ts`, `app/components/tick-inspector.tsx`, `app/components/signal-chart.tsx`, `app/components/narrative-panel.tsx`, `app/components/cognitive-state.tsx`

### Docs
`cognitive-loop/README.md`

---

## Migration Strategy

Clean break — no backward-compatible aliases. This is pre-1.0 and all consumers are in-repo.

Single atomic commit. A partial rename won't compile.

## Verification

```bash
bunx nx run-many -t lint test build typecheck
```
