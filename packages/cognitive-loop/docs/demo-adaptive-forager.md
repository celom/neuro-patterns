# The Adaptive Forager — Cognitive Loop Visual Demo

> Three-agent consensus design (Damasio, Dennett, Deutsch) for a visual demo of `@celom/cognitive-loop`.

---

## Overview

A **2D foraging creature** navigating an environment with nutrients, threats, and other agents — with **regime changes** that periodically alter the rules (food becomes poison, safe zones become dangerous). This forces genuine theory-creation, not just parameter tuning.

The demo makes all 11 stages of the cognitive tick visible in real-time:

```
perceive → predict → surprise → modulate → compete →
broadcast → deliberate → observe → narrate → act → consolidate
```

---

## Why This Scenario

Each theoretical perspective demands something different from the demo. The foraging-with-regime-changes scenario satisfies all three simultaneously.

### Damasio (Neuroscience — Body-as-Primary)

Body state (energy, arousal, stress) drives the Transducer-to-Dial-to-Competition chain. The body is primary, not decorative. Somatic markers are the causal mechanism: the creature's physiological state drives neuromodulatory changes, which shift the competitive landscape of behavioral strategies.

- The Afferent Transducer converts interoceptive signals into ModulatorDrives
- The Neuromodulatory Dial adjusts gain across all downstream patterns
- Homeostatic regulation provides the teleological ground — the creature flees not because it "knows" threats are bad, but because somatic markers shifted the modulatory landscape

### Dennett (Philosophy — Anti-Cartesian)

Ecologically valid — viewers naturally take the intentional stance ("it wants food", "it's afraid"). Then the demo reveals the mechanism is "stupid demons all the way down." No homunculus, no Cartesian Theater.

- The Narrative Self is the press secretary, not the driver — it confabulates post-hoc rationalizations
- The Pandemonium shows competing drafts with no central editor
- "Competence without comprehension" — clever behavior from mechanical competition

### Deutsch (Epistemology — Hard-to-Vary)

Regime changes force conjecture-and-refutation. Ablation proves every pattern is load-bearing. Reactive agents die at regime shifts; only theory-creating agents survive.

- Bold conjectures about environmental rules, subjected to criticism via prediction error
- Knowledge growth is visible as theory genealogy (conjectures formed, refuted, replaced)
- Substrate independence: the loop's structure is invariant over the choice of `T`

---

## The `T` Type

```typescript
interface ForagerState {
  // Body (Damasio) — homeostatic grounding
  energy: number;        // 0-1, depletes over time, restored by nutrients
  arousal: number;       // 0-1, spikes on surprise/threat, decays to baseline
  stress: number;        // accumulated prediction error, modulates epistemic risk

  // World (Dennett) — behavioral grounding
  position: [number, number];
  heading: number;
  visibleCells: CellObservation[];

  // Knowledge (Deutsch) — epistemic grounding
  activeTheory: EnvironmentTheory;
  theoryCandidates: EnvironmentTheory[];
  predictionError: number;
}

interface EnvironmentTheory {
  rules: Map<CellType, PredictedBehavior>;
  confidence: number;
  formationTick: number;
  refutationCount: number;
}

interface CellObservation {
  type: CellType;
  position: [number, number];
  distance: number;
  direction: number;
}

type CellType = 'nutrient' | 'toxin' | 'neutral' | 'agent';
type Action = 'move-forward' | 'turn-left' | 'turn-right' | 'eat' | 'flee' | 'wait';
```

This type has three strata — body, world, knowledge — each grounded in one of the three perspectives. None is reducible to the others:

- Body state modulates _how aggressively_ the agent revises theories (high stress increases willingness to abandon current theory)
- World state provides the observations against which theories are tested
- Knowledge state represents genuine conjectures that can be wrong

---

## Panel Layout

Four panels plus a collapsible control bar. Four, not five — complexity should emerge from interactions between simple, legible panels, not from cramming more information onto the screen.

```
+----------------------------+----------------------------+
|                            |                            |
|     1. WORLD VIEW          |   2. COGNITIVE RING        |
|     (top-left)             |      + PANDEMONIUM         |
|                            |      (top-right)           |
+----------------------------+----------------------------+
|                            |                            |
|   3. BODY + MODULATORS     |   4. NARRATIVE DRAFTS      |
|     (bottom-left)          |      + THEORY              |
|                            |      (bottom-right)        |
+----------------------------+----------------------------+
    [ ABLATION CONTROLS + SPEED — collapsible bottom bar ]
```

---

## Panel Details

### Panel 1: World View (top-left)

The 2D grid world. The creature, nutrients, toxins, other agents. **No internal state overlay** — this is the anti-Cartesian commitment. The viewer watches the creature the way you watch a beetle on the sidewalk: you see behavior, you infer cognition.

**What is shown:**

- A ~15x15 grid with the creature, food sources (green), toxins (red), other agents (gray)
- The creature's vision cone as a translucent wedge
- Movement trail (fading) showing recent trajectory
- **Counterfactual ghosts**: faint dotted paths showing the top 2 alternative trajectories the creature considered (from the Counterfactual Engine). These fade after 3 ticks.

**What is NOT shown:**

- No thought bubbles, no belief overlays, no "what the creature is thinking"
- No somatic state numbers on the creature itself

**Behavioral tells (body state visible _through behavior_, not overlays):**

- Low energy → movement becomes more directed, less exploratory
- High arousal → movement becomes jittery, rapid heading changes
- High stress → erratic, switching between approach and avoidance

**Regime changes:**

When a regime shift occurs, the world visibly changes (food distribution shifts, cell types swap). The creature's behavior temporarily degrades — it continues following old patterns until prediction errors accumulate. This visual lag between reality and belief is one of the most important things the demo shows.

### Panel 2: Cognitive Ring + Pandemonium (top-right)

The 11 stages arranged in a circle, animated each tick. A bright pulse traverses the ring from perceive through consolidate.

```
              perceive
          consolidate   predict
        narrate           surprise
         act               modulate
          observe         compete
            deliberate  broadcast
```

**Stage animation:**

- Each stage lights up as the tick passes through it
- Connection thickness varies with signal magnitude
- When workspace ignites at broadcast, an outward pulse radiates to all nodes — the "ignition" moment from Global Neuronal Workspace theory
- Ablated stages go dark; the pulse skips them

**Inside the ring — Pandemonium:**

Competing demons shown as horizontal bars:
- "forage-known" — exploit known food sources
- "explore" — search unknown territory
- "flee" — escape nearby threats
- "rest" — conserve energy
- "test-theory" — deliberately probe uncertain cells
- "approach-agent" — interact with other agents

Bar length = raw strength. Bar opacity = post-inhibition effective strength. Winner highlighted. Losers fade. When body state shifts (Panel 3), the competition visibly reweights.

**Generation counter** in the ring center: how many theory revisions the creature has undergone.

### Panel 3: Body + Modulators (bottom-left)

The somatic state dashboard — where the causal chain body → modulation → competition → behavior becomes visible.

**Top half — Homeostatic Gauges:**

Three horizontal bars:
- **Energy** (blue): depletes continuously, spikes on feeding
- **Arousal** (amber): pulses when elevated, spikes on surprise/threat
- **Stress** (red): accumulated prediction error, slow decay

When a gauge crosses a threshold that triggers a modulation shift, a brief annotation appears: "arousal spike → competition narrowed."

**Bottom half — Neuromodulator Channels:**

Four horizontal bars showing tonic level + phasic burst:
- **DA** (dopamine, blue): exploration drive, reward prediction
- **NE** (norepinephrine, red): alertness, precision sensitivity
- **ACh** (acetylcholine, yellow): attentional focus, learning rate
- **5-HT** (serotonin, green): behavioral inhibition, patience

When cross-channel rules fire (DA-NE reciprocal, NE-5HT antagonism), a brief arc flashes between the two bars.

**The key visual connection:** When a homeostatic gauge pulses, the modulator bars animate, and the competition in Panel 2 visibly shifts. The body drives the mind, not the reverse.

### Panel 4: Narrative Drafts + Theory (bottom-right)

Two sub-views, stacked:

**Top — Narrative Drafts (Dennett):**

A scrolling text log of post-hoc rationalizations from the Narrative Self:
- "Moved north because I detected food nearby."
- "Fled because the threat was too close."
- "Exploring because I've exhausted known resources."

**Amber divergence highlights:** When the Heterophenomenological Observer detects that the narrative's attribution does not match the actual Pandemonium winner, the line is highlighted in amber. Example: the agent moved north because the "explore" demon won, but the narrative attributes the move to a food source that happened to be in that direction. The press secretary confabulates.

Multiple drafts shown simultaneously — dominant narrative at full opacity, alternative drafts faded. This makes the Multiple Drafts model tangible.

**Bottom — Theory Panel (Deutsch):**

The agent's current environmental theory as a rule table:
- "red cells → food after 3 ticks"
- "blue cells → always safe"
- "agents near food → competitive"

With:
- **Confidence bar**: how certain the agent is in its current theory
- **Prediction-error sparkline**: recent error history
- **Theory genealogy strip**: horizontal timeline showing which theory was active when, with branch points (conjecture) and cross-outs (refutation)

When the theory is wrong (post regime-change), the sparkline spikes, the confidence drops, new candidate theories appear, and the old theory is crossed out and replaced. This is conjecture-and-refutation made visible.

### Ablation Bar (collapsible bottom)

11 toggle switches — one per pattern slot:

| Toggle | Pattern | What Breaks When Disabled |
|--------|---------|--------------------------|
| Transducer | Afferent Transducer | Emotionally flat, responds to threats too slowly |
| Prediction | Predictive Hierarchy | Purely reactive, no anticipation |
| Competition | Pandemonium Engine | Stimulus-response, no strategy selection |
| Workspace | Global Workspace | No attentional selection, no ignition |
| Dial | Neuromodulatory Dial | No mood, identical response to every stimulus |
| Observer | Heterophenomenological Observer | No divergence detection, unchecked confabulation |
| Narrative | Narrative Self | Behavior unchanged (proving it's not the driver), log goes silent |
| Consolidation | Memory Consolidation Loop | Cannot remember past regimes |
| Counterfactuals | Counterfactual Engine | No deliberation, no paths-not-taken |
| Intentional Stance | Intentional Stance Adapter | Cannot model other agents' behavior |
| Repertoire | Adaptive Repertoire | Cannot maintain diverse strategies |

Live metrics: foraging efficiency, prediction accuracy, narrative coherence, survival time.

---

## The "Aha Moment"

The sequence that demonstrates emergent cognition without a central controller:

1. **Regime shift occurs** — food distribution changes, a nutrient becomes a toxin
2. **Predictions fail** → prediction error spikes in the Theory Panel (Deutsch)
3. **Stress rises** → arousal spikes → NE surges in the Body Panel (Damasio)
4. **Competition shifts** → exploit demons fade, explore demons surge in the Pandemonium (Dennett)
5. **Narrative confabulates** → "I approached food" — but it's now poison → amber highlight (Dennett)
6. **New theory conjectured** → old theory refuted → theory genealogy branches (Deutsch)
7. **If theory works** → stress drops → exploit regains dominance → homeostatic settling (Damasio)

**Nobody told the creature to adapt. No if-else chain. The behavior emerged from 11 interacting patterns.**

---

## Interactive Controls

- **Speed control**: tick rate slider (1-60 ticks/sec, default ~2 for visual legibility). Pause and step-through mode for individual ticks.
- **Regime trigger**: manually force a regime change, or let it happen stochastically
- **Scenario presets**:
  - "Calm foraging" — stable environment, creature settles into routines
  - "Sudden threat" — a threat appears near the creature
  - "Approach-avoidance conflict" — nutrient placed next to a threat
  - "Regime crisis" — rapid succession of regime changes
  - "Energy crisis" — creature depleted, must find food urgently
  - "Other-agent encounter" — another agent competes for the same resource
- **Inject stimulus**: click on the world to place a nutrient or threat
- **Ablation toggles**: disable/enable any pattern in real-time

---

## Environment Design

### World

- ~15x15 grid — large enough for interesting behavior, small enough to be visually parseable
- 5-8 food sources that deplete and regenerate
- 1-2 threats that may move
- 2-3 other agents with fixed strategies (one greedy, one random, one oscillating)

### Regime Changes

Regimes define the rules of the environment. At regime shifts:
- Nutrient/toxin cell types may swap
- Food regeneration patterns change
- Threat behavior changes (stationary → mobile, or vice versa)
- Safe zones become dangerous

The creature does not know when regime changes occur. It must discover them through prediction error.

### Regime Detection Latency

The gap (in ticks) between a regime change and the creature adapting its behavior. This metric should **decrease over time** — the creature gets better at detecting and recovering from surprises. This is knowledge growth, measurable and visible in the Timeline.

---

## How Each of the 11 Stages Manifests

| Stage | Pattern | What Happens | Visual |
|-------|---------|--------------|--------|
| **perceive** | Domain Adapter | Read visible cells + body state | Vision cone flashes in World |
| **predict** | Predictive Hierarchy | Generate expectation for this tick | Ghost overlay of predicted cell states |
| **surprise** | Afferent Transducer | Appraise: valence, arousal, novelty, goal-relevance, conflict | Appraisal radar in Body Panel |
| **modulate** | Neuromodulatory Dial | Adjust DA/NE/ACh/5-HT from appraisal | Modulator bars animate |
| **compete** | Pandemonium Engine | Demons bid, lateral inhibition, winner selected | Pandemonium bars race |
| **broadcast** | Global Workspace | Winner enters workspace, all subscribers notified | Ring ignition pulse |
| **deliberate** | Counterfactual + Intentional Stance + Repertoire | What-if paths, other-agent models, strategy selection | Ghost paths in World, theory candidates |
| **observe** | Heterophenomenological Observer | Compare self-report to actual behavior | Divergence count updates |
| **narrate** | Narrative Self | Reconstruct episode narrative | Text log updates, possible amber highlight |
| **act** | Domain Adapter | Execute action in world | Creature moves |
| **consolidate** | Memory Consolidation Loop | Encode high-salience experiences, replay | Memory buffer indicator |

---

## Technical Architecture

### Data Flow

```
DomainAdapter.perceive()
  → TickTrace<ForagerState> flows through 11 stages
  → onTick(trace) callback
  → React state reducer distributes trace slices to 4 panels
  → DomainAdapter.act() updates world
```

### Key Dependencies

- `createCognitiveLoop()` + `createTopology()` — tick engine
- `TickTrace<T>` — provides all data for all panels
- `runAblationStudy()` + `PatternSlot` — powers ablation toggles
- `DomainAdapter<T>` — wraps the 2D world simulation
- `onTick` callback — streams traces to visualization

### Rendering Stack

- **World Panel**: HTML5 Canvas or Pixi.js for performant 2D rendering
- **Cognitive Ring**: SVG with CSS animations
- **Body/Modulator Panel**: SVG or React components
- **Narrative/Theory Panel**: React components with scrolling text
- **Charts/Sparklines**: lightweight charting (e.g., D3 sparklines or uPlot)

### Estimated Code Distribution

- ~60% visualization (panels, animations, layout)
- ~30% domain adapter (world simulation, creature physics, nutrient/toxin/agent dynamics)
- ~10% wiring (connecting cognitive-loop and neuro-patterns to the visualization layer)

The patterns themselves are already implemented and tested (283 tests across 14 spec files).

---

## Design Principles

1. **No Cartesian Theater** — no panel claims to show "what the creature is really thinking." We show mechanisms, not qualia.
2. **Body is primary** — somatic state changes _precede_ cognitive changes. The causal chain is visible across panels.
3. **Every pattern is load-bearing** — ablation proves it. Remove any one, behavior degrades in a specific, visible way.
4. **Narrative is post-hoc** — the press secretary confabulates, and we catch it in amber.
5. **Knowledge grows** — the creature doesn't just learn; it creates and destroys theories. Regime detection latency decreases over time.
6. **Intelligence is a process, not a place** — an ongoing, messy, competitive, revisable, embodied, fallible process of coping with a world that keeps changing the rules.
