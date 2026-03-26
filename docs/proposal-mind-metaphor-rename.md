# Proposal: Rename `@celom/cognitive-loop` API to Mind Metaphor

## Problem

The cognitive-loop package's public API uses technically precise but academically heavy names — `CognitiveLoop`, `CognitiveTopology`, `TopologyBuilder`, `DomainAdapter`, `TickTrace`, `SignalBus`. These require neuroscience literacy to parse. A newcomer has to understand what a "topology" is before they can wire a loop, and what a "tick trace" is before they can inspect a cycle.

## Proposal

Replace the API surface with a **Mind metaphor** — everyday cognitive vocabulary that clicks immediately. The neuroscience stays in the pattern implementations (`@celom/neuro-patterns`); the orchestration layer speaks in terms anyone understands.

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
const circuitry = wire(embodiment)
  .withFeeling(appraisal)
  .withExpectation(hierarchy)
  .withUrges(demons)
  .withAttention(workspace)
  .withMood(dial)
  .withIntrospection(observer)
  .withStory(narrative)
  .withMemory(consolidation)
  .withImagination(counterfactuals)
  .withEmpathy(intentionalStance)
  .withHabits(repertoire)
  .build();

const mind = awakenMind(circuitry);
const moment = mind.think();
```

---

## Rename Map

### Core Engine (`cognitive-loop.ts` → `mind.ts`)

| Current | Proposed |
|---------|----------|
| `CognitiveLoop<T>` | `Mind<T>` |
| `.tick()` | `.think()` |
| `.run(n)` | `.ponder(n)` |
| `.tickCount` | `.thoughts` |
| `.topology` | `.circuitry` |
| `createCognitiveLoop()` | `awakenMind()` |

### Wiring (`topology.ts` → `circuitry.ts`)

| Current | Proposed |
|---------|----------|
| `CognitiveTopology<T>` | `Circuitry<T>` |
| `TopologyBuilder<T>` | `CircuitryBuilder<T>` |
| `createTopology()` | `wire()` |

### Faculties (topology slots)

| Current Field | Proposed Field | Builder Method | Intuition |
|---------------|----------------|----------------|-----------|
| `adapter` | `embodiment` | *(required param)* | The body — senses + muscles |
| `transducer` | `feeling` | `.withFeeling()` | How does this feel? |
| `predictiveHierarchy` | `expectation` | `.withExpectation()` | What do I expect to happen? |
| `pandemonium` | `urges` | `.withUrges()` | Competing impulses bidding for control |
| `workspace` | `attention` | `.withAttention()` | What gets broadcast to the whole mind |
| `dial` | `mood` | `.withMood()` | Neuromodulatory tone |
| `observer` | `introspection` | `.withIntrospection()` | Am I being consistent? |
| `narrativeSelf` | `story` | `.withStory()` | Who am I? What just happened? |
| `consolidationLoop` | `memory` | `.withMemory()` | What's worth remembering? |
| `counterfactualEngine` | `imagination` | `.withImagination()` | What if I'd done something else? |
| `intentionalStance` | `empathy` | `.withEmpathy()` | What do others want? |
| `repertoire` | `habits` | `.withHabits()` | Tried-and-true behavioral strategies |
| `onTick` | `onThought` | `.withOnThought()` | Callback after each thought |

### Boundary (`domain-adapter.ts` → `embodiment.ts`)

| Current | Proposed |
|---------|----------|
| `DomainAdapter<T>` | `Embodiment<T>` |
| `.perceive()` | `.sense()` |
| `.act()` | `.act()` *(stays)* |

### Trace (`tick-trace.ts` → `moment.ts`)

| Current | Proposed |
|---------|----------|
| `TickTrace<T>` | `Moment<T>` |
| `.tickNumber` | `.cycle` |
| `.signals` | `.impressions` |

All other `Moment<T>` fields stay unchanged — `percept`, `appraisal`, `prediction`, `predictionErrors`, `modulatorState`, `competitionTrace`, `broadcast`, `counterfactuals`, `divergences`, `narrativeState`, `action`, `durationMs`, `timestamp`.

### Signals (`signal.ts` → `awareness.ts`)

| Current | Proposed |
|---------|----------|
| `Signal<T>` | `Impression<T>` |
| `SignalBus<T>` | `Awareness<T>` |
| `CycleStage` | `Phase` |
| `createSignalBus()` | `createAwareness()` |

### Phases (the 11-stage cycle)

| Current | Proposed |
|---------|----------|
| `perceive` | `sense` |
| `predict` | `expect` |
| `surprise` | `feel` |
| `modulate` | `modulate` |
| `compete` | `urge` |
| `broadcast` | `attend` |
| `deliberate` | `deliberate` |
| `observe` | `introspect` |
| `narrate` | `narrate` |
| `act` | `act` |
| `consolidate` | `remember` |

### Ablation (`ablation.ts` — file stays)

| Current | Proposed |
|---------|----------|
| `ALL_SLOTS` | `ALL_FACULTIES` |
| `PatternSlot` | `Faculty` |
| `PatternFactories<T>` | `FacultyFactories<T>` |
| `AblationConfig.adapter` | `AblationConfig.embodiment` |

Result types stay: `AblationConfig`, `AblationMetrics`, `AblationResult`, `AblationComparison`, `AblationStudy`, `runAblationStudy`.

### Noop Defaults (`defaults.ts` — file stays)

| Current | Proposed |
|---------|----------|
| `noopTransducer()` | `noopFeeling()` |
| `noopPredictiveHierarchy()` | `noopExpectation()` |
| `noopPandemonium()` | `noopUrges()` |
| `noopDialController()` | `noopMood()` |
| `noopObserver()` | `noopIntrospection()` |
| `noopNarrativeSelf()` | `noopStory()` |
| `noopConsolidationLoop()` | `noopMemory()` |
| `noopCounterfactualEngine()` | `noopImagination()` |
| `noopIntentionalStance()` | `noopEmpathy()` |
| `noopRepertoire()` | `noopHabits()` |

---

## Scope

### What changes
- `@celom/cognitive-loop` public API: types, interfaces, functions, constants, file names
- All consumer code in `demo-forager`, `demo-viz`, `demo-vigil`

### What does NOT change
- `@celom/neuro-patterns` types (`Pandemonium`, `AfferentTransducer`, `PredictiveHierarchy`, etc.) — these are the theory layer and keep their neuroscience names
- The `@celom/cognitive-loop` package name itself
- Ablation result types (`AblationMetrics`, `AblationResult`, etc.)

---

## Affected Files (32)

### Core package (10)
| File | Change |
|------|--------|
| `cognitive-loop/src/lib/cognitive-loop.ts` | Rename → `mind.ts`, rewrite |
| `cognitive-loop/src/lib/topology.ts` | Rename → `circuitry.ts`, rewrite |
| `cognitive-loop/src/lib/domain-adapter.ts` | Rename → `embodiment.ts`, rewrite |
| `cognitive-loop/src/lib/tick-trace.ts` | Rename → `moment.ts`, rewrite |
| `cognitive-loop/src/lib/signal.ts` | Rename → `awareness.ts`, rewrite |
| `cognitive-loop/src/lib/defaults.ts` | Rename exports |
| `cognitive-loop/src/lib/ablation.ts` | Update types + internals |
| `cognitive-loop/src/lib/cognitive-loop.spec.ts` | Rename → `mind.spec.ts`, rewrite |
| `cognitive-loop/src/lib/ablation.spec.ts` | Update references |
| `cognitive-loop/src/index.ts` | Update barrel paths |

### demo-forager (8)
`domain/topology.ts`, `domain/adapter.ts`, `hooks/useSimulation.ts`, `components/CognitiveRing.tsx`, `components/AblationBar.tsx`, `components/NarrativePanel.tsx`, `components/WorldPanel.tsx`, `components/BodyPanel.tsx`

Consumer-specific renames: `ForagerLoop` → `ForagerMind`, `createForagerLoop()` → `createForagerMind()`, `.loop` field → `.mind` field.

### demo-viz (7)
`hooks/use-cognitive-loop.ts`, `hooks/use-market-pulse.ts`, `hooks/use-ablation-study.ts`, `components/cognitive-loop/signal-bus-viz.tsx`, `components/cognitive-loop/pipeline-flow.tsx`, `components/ablation/trace-detail.tsx`, `components/ablation/comparison-table.tsx`

### demo-vigil (6)
`pipeline/create-monitor.ts`, `app/use-monitor.ts`, `app/components/tick-inspector.tsx`, `app/components/signal-chart.tsx`, `app/components/narrative-panel.tsx`, `app/components/cognitive-state.tsx`

### Docs (1)
`cognitive-loop/README.md`

---

## Migration Strategy

Clean break — no backward-compatible aliases. This is pre-1.0 and all consumers are in-repo.

Single atomic commit. A partial rename won't compile.

## Verification

```bash
bunx nx run-many -t lint test build typecheck
```
