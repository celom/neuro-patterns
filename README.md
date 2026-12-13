# Neuro Patterns: Elements of Reusable Cognitive Architecture

A TypeScript library that catalogs design patterns for cognitive and neural architectures, in the tradition of *Design Patterns: Elements of Reusable Object-Oriented Software* (Gang of Four). Each pattern is a composable, substrate-independent building block grounded in neuroscience, philosophy of mind, and distributed systems theory.

## What this is

The Gang of Four gave software engineers a shared vocabulary for recurring object-oriented designs. Decades later, cognitive science, neuroscience, and AI have accumulated their own recurring architectural solutions -- predictive hierarchies, competitive selection, global information broadcast, memory replay, metacognitive monitoring, population coding, neuromodulation, narrative identity, counterfactual reasoning, intentional interpretation -- but they lack the same rigorous, cataloged treatment.

**Neuro Patterns** fills that gap. Each pattern is documented as a first-class TypeScript interface with clear intent, structure, trade-offs, and composability -- and each one maps to identifiable brain circuits with citations.

## The patterns

### Predictive Loop

A hierarchy of layers where predictions flow top-down and error signals flow bottom-up, refining an internal model through iterative conjecture and criticism.

**Think of it like:** A chain of editors at a newspaper. The editor-in-chief predicts what the story says, the section editor compares that to the draft, and corrections flow back up. Each editor only needs to fix what their level got wrong.

**Real-world uses:** Predictive coding in visual cortex (Rao & Ballard 1999), Helmholtz machines, any system that learns by minimizing surprise rather than following a global loss function.

### Pandemonium Engine

Independent specialists ("demons") race in parallel, each producing a scored bid. An inhibition strategy resolves the competition into a coherent response.

**Think of it like:** A room full of experts shouting answers to a question. A moderator picks the loudest (most confident) voice. Swap the moderator's rules -- pick the top three, or let everyone speak proportionally to confidence -- and you get qualitatively different behavior without changing the experts.

**Real-world uses:** Selfridge's Pandemonium (1959), Mixture of Experts (Jacobs et al. 1991), attention heads in transformers, any architecture where parallel competition replaces serial pipelines.

### Global Workspace Broadcast

Specialists compete for access to a shared workspace. The winner's message is broadcast to all other specialists, enabling flexible information integration without combinatorial wiring.

**Think of it like:** A conference stage with one microphone. Many speakers want the mic, but only the most urgent message gets broadcast to the entire room. Everyone hears it and can react, but they don't need to know about each other directly.

**Real-world uses:** Global Workspace Theory (Baars 1988), cross-attention in transformers, publish-subscribe architectures, any system that needs selective information sharing across independent modules.

### Memory Consolidation Loop

A fast buffer captures experiences as they happen. A replay strategy selects which experiences to revisit, and a slow learner integrates them into durable knowledge -- decoupling the time of experience from the time of learning.

**Think of it like:** Taking notes during a lecture (fast buffer), then studying your highlighted notes that night (replay strategy), gradually building lasting understanding (consolidation target). You can't study everything, so what you choose to review shapes what you remember.

**Real-world uses:** Complementary Learning Systems theory (McClelland et al. 1995), DQN experience replay (Mnih et al. 2015), write-ahead logs in databases, event sourcing with snapshot materialization.

### Heterophenomenological Observer

Collects a system's self-reports and external observations as parallel data streams, compares them through pluggable divergence strategies, and emits modulation feedback when discrepancies are found -- without the observer needing to "understand" the system it monitors.

**Think of it like:** An auditor who compares what a department *says* it's doing (self-reports) with what the numbers *show* it's doing (observations). The auditor doesn't need to understand the department's work -- just measure the gap. When the gap is large, a signal goes out to adjust.

**Real-world uses:** The anterior insula / dorsal ACC salience network (Craig 2009), LIME/SHAP model interpretability, LLM hallucination detection, chaos engineering (Netflix Chaos Monkey).

### Adaptive Repertoire

A diverse population of cooperative members each contribute an output. The repertoire holds one weight per member: a diversity strategy revises the weights every cycle, scaled by an adjustable learning rate, and they persist across cycles. A cross-check aggregator combines the weighted outputs so that uncorrelated errors cancel. The dual of competitive selection: where Pandemonium asks "which one is best?", the Repertoire asks "what do they agree on?"

**Think of it like:** A jury deliberation. Each juror has their own biases and blind spots, but if their errors are independent, the majority vote is more reliable than any individual. The key is maintaining diversity -- if all jurors read the same news source, the ensemble advantage disappears.

**Real-world uses:** Population coding in V1 (Pouget et al. 2000), motor cortex population vectors (Georgopoulos et al. 1986), Random Forests (Breiman 2001), error-correcting codes (Shannon/Hamming), Byzantine fault tolerance.

### Neuromodulatory Dial

Four-channel gain modulation (dopamine, norepinephrine, acetylcholine, serotonin) that sets operating parameters of other patterns without carrying specific content. Gain functions write each channel's level to a parameter: softmax temperature (Pandemonium), precision (Predictive Loop), learning rate (Adaptive Repertoire), replay temporal window (Memory Consolidation), check gain (Afferent Transducer). Each channel has tonic (slow baseline) and phasic (fast transient) dynamics, cross-channel interaction rules, and homeostatic drift toward set-points.

**Think of it like:** The lighting and temperature controls in a concert hall. They don't play music themselves, but they change how the music sounds and feels. Turn up the "urgency" dial (norepinephrine) and every performer plays more precisely; turn up the "reward" dial (dopamine) and the selection of who gets to solo becomes sharper.

**Real-world uses:** Dopamine reward prediction error (Schultz, Dayan & Montague 1997), LC-NE adaptive gain theory (Aston-Jones & Cohen 2005), cholinergic cortical plasticity (Hasselmo 2006), serotonergic temporal discounting (Miyazaki et al. 2014).

### Narrative Self Aggregator

Consumes memory traces, segments them into episodes at temporal or salience boundaries, and applies mechanical editorial strategies (recency weighting, coherence maximization) to produce revisable narrative trajectories. Multiple NarrativeSelves can operate on the same trace stream with different strategies -- Dennett's Multiple Drafts model realized as a software pattern.

**Think of it like:** A film editor working with raw footage. The same rushes can be cut into a thriller or a comedy depending on the editorial strategy -- which scenes to emphasize, which to cut, how to order them. The "self" is not in the footage but in the editorial perspective.

**Real-world uses:** Hippocampal event segmentation (Baldassano et al. 2017), Default Mode Network narrative construction (Hassabis & Maguire 2007), schema-consistent reconstruction (Bartlett 1932), event sourcing in software architecture, Dennett's Multiple Drafts model (1991).

### Repertoire of Counterfactuals

Enables decoupled modal reasoning: generates hypothetical scenarios via interventions (Pearl's do-operator), simulates their consequences without updating the world model, and ranks outcomes by contrastive value. The key invariant is decoupling -- the simulator calls predict() but never update(), so imagined outcomes cannot contaminate consolidated knowledge.

**Think of it like:** A chess player who imagines moving a piece, traces the consequences three moves ahead, then puts the piece back without disturbing the board. The board (world model) is unchanged, but the player now knows which moves lead to trouble.

**Real-world uses:** Pearl's causal inference (2009), model-based reinforcement learning (Daw et al. 2005), Monte Carlo tree search (Coulom 2006), hippocampal preplay (Dragoi & Tonegawa 2011), counterfactual explanations in XAI (Wachter et al. 2017).

### Intentional Stance Adapter

Wraps any subsystem, attributes beliefs and desires to it from observed behavior, and predicts its behavior with the predictor of the current stance: a rationalizer at the intentional stance, optional design and physical predictors below it. When the current stance's windowed accuracy falls below a threshold, the adapter demotes one stance down Dennett's hierarchy (intentional → design → physical), skipping stances without a predictor; it promotes when the next higher stance predicts accurately again. Purely observational -- the adapter has no side effects on the wrapped system.

**Think of it like:** A wildlife biologist watching a crow and saying "it *wants* the food and *believes* the stick can reach it." The biologist doesn't claim the crow has a philosophy degree -- but the belief-desire framework predicts the crow's next move better than describing its neurons. If the framework stops working, the biologist falls back to describing the crow's mechanisms.

**Real-world uses:** Dennett's intentional stance (1987), Theory of Mind in social neuroscience (Saxe & Kanwisher 2003), BDI agent architecture (Bratman 1987; Rao & Georgeff 1995), multi-agent modeling with interactive POMDPs (Gmytrasiewicz & Doshi 2005).

### Afferent Transducer

Translates raw sensory input into pattern-native signals through independent appraisal dimension checks (valence, arousal, novelty, goal-relevance, conflict). Each check reads only the raw input and maps to a specific nucleus-to-modulator projection pathway. A draft strategy turns the checked dimensions into candidate interpretations. The default router blends, by salience, the drafts that survive an optional Pandemonium inhibition strategy into one appraisal profile, and routes it as Dial drives, workspace salience and demon modifiers.

**Think of it like:** A border checkpoint with five independent inspectors -- each stamps the package for one dimension (dangerous? urgent? novel? relevant? conflicting?) without seeing each other's stamps. Only after all stamps are collected does the routing clerk decide where to send the package.

**Real-world uses:** Scherer's Component Process Model (2009), LeDoux's dual-route amygdala processing (1996), Damasio's somatic marker hypothesis (1994), Craig's interoceptive inference (2009), Ochsner & Gross reappraisal (2005).

## Composition

The patterns compose. This is not an accident -- it's a design principle. Every pattern specifies how it wires to the others.

A full pipeline might look like:

```
Adaptive Repertoire  →  Pandemonium Engine  →  Global Workspace  →  Memory Consolidation  →  Predictive Loop
  (train diverse          (select the best       (broadcast to          (buffer & replay         (refine internal
   population)              contender)             all modules)           over time)               model)
```

With the **Neuromodulatory Dial** adjusting operating parameters of other patterns, the **Narrative Self Aggregator** constructing revisable identity from memory traces, the **Repertoire of Counterfactuals** exploring hypothetical alternatives through decoupled simulation, the **Intentional Stance Adapter** attributing beliefs and desires to any subsystem, the **Afferent Transducer** translating raw input into appraisal-routed signals, and the **Heterophenomenological Observer** monitoring everything for self-report / observation divergence.

`composition.spec.ts` tests these seams:

- **Competition → Broadcast → Buffering:** The winning Pandemonium bid is broadcast by the Global Workspace and encoded into the experience buffer
- **Workspace competition → Buffering:** `Workspace.compete()` polls specialists' proposals; the winner reaches the buffer encoder
- **Buffering → Learning:** Consolidated replays train the predictive hierarchy
- **Full pipeline:** Competition → broadcast → consolidation → learning
- **Temporal decoupling:** Uniform replay keeps early broadcasts in the model; recent-only replay forgets them
- **Observer + Pandemonium:** Bid strength as self-report against measured output quality
- **Observer + Predictive Loop:** Training error as self-report against held-out error
- **Observer → Predictive Loop:** Divergence-driven precision modulation damps an oscillating model
- **Nursery → Arena:** Repertoire training changes which demon wins; `repertoireAsDemons()` bids with the trained weights
- **Observer + Repertoire:** Diversity collapse detected as a drop in disagreement
- **Dial → Pandemonium:** DA sets the softmax temperature; the winning bid's share rises
- **Observer → Dial → Predictive Loop:** Divergence drives NE; NE sets precision and the update per sweep
- **Dial → Repertoire:** ACh sets the learning rate and the weight change per cycle
- **Dial → Memory (window):** 5-HT sets the replay temporal window; older traces become eligible
- **Dial → Memory (gate):** A gate reading Dial state passes consolidation depth to a durable target
- **Dial → four patterns:** One tick sets temperature, precision, learning rate and temporal window
- **Memory → Narrative:** Buffer trace timestamps set episode boundaries
- **Narrative → Observer:** Coherence scores become self-reports for confabulation detection
- **Narrative → Consolidation:** A replay cycle reconstructs the narrative
- **Dial → Narrative:** A DA gain function scales episode salience through a caller-supplied editorial strategy
- **Predictive Loop → Counterfactuals:** Trained layers serve as decoupled simulators (predict without update)
- **Counterfactuals → Memory:** The highest-contrast outcome becomes the highest-arousal trace and is replayed first
- **Narrative → Counterfactuals:** Episode boundaries serve as branch points for hypothetical scenarios
- **Observer → Counterfactuals:** Divergence magnitudes select scenarios via `divergenceDrivenGenerator()`
- **Dial → Counterfactuals:** DA level sets exploration breadth for scenario generation
- **Intentional Stance → Observer:** Prediction accuracy as self-report for divergence detection
- **Intentional Stance + Counterfactuals:** Adapter predicts the next simulated (counterfactual) outcome
- **Intentional Stance wraps Pandemonium:** BehaviorTap observes competition outcomes without side effects
- **Transducer → Dial → Predictive Loop:** Arousal drives NE; NE sets precision and the update per sweep
- **Transducer → Global Workspace:** The higher-salience appraisal wins the broadcast via `appraisalAsBroadcast()`
- **Transducer → Pandemonium:** Appraised arousal decides which demon wins
- **Dial ↔ Transducer:** Arousal drives NE; NE gain amplifies the next appraisal
- **Transducer → Observer:** Drafts as self-reports for divergence detection
- **Transducer → Memory:** `appraisalToSomaticMarker()` keeps valence in the trace marker

## Architectural principles

1. **Substrate independence** -- Knowledge is defined by what transformations it enables, not how it's encoded
2. **Composability** -- Every pattern specifies composition with existing ones
3. **Anti-Cartesian** -- No centralized observer or homunculus; intelligence emerges from mechanical parts
4. **Hard-to-vary** -- Every component is load-bearing; remove any piece and the pattern breaks
5. **Neuroanatomical grounding** -- Each pattern maps to identifiable brain circuits with citations

## Getting started

```sh
# install dependencies
bun install

# build the library
bunx nx build neuro-patterns

# test the library
bunx nx test neuro-patterns

# build, typecheck, lint and test both packages
bunx nx run-many -t build typecheck lint test
```

Each pattern has a spec file beside its source, and `composition.spec.ts` tests the seams between patterns. The `cognitive-loop` specs cover the tick engine and ablation studies.

## Project structure

```
neuro-patterns/
  packages/
    neuro-patterns/           # core library (@celom/neuro-patterns)
      src/
        index.ts                      # public exports
        lib/
          predictive-loop.ts          # Pattern #1
          pandemonium.ts              # Pattern #2
          global-workspace.ts         # Pattern #3
          memory-consolidation.ts     # Pattern #4
          heterophenomenological-observer.ts  # Pattern #5
          adaptive-repertoire.ts      # Pattern #6
          neuromodulatory-dial.ts     # Pattern #7
          narrative-self.ts           # Pattern #8
          counterfactual-engine.ts    # Pattern #9
          intentional-stance.ts       # Pattern #10
          afferent-transducer.ts      # Pattern #11
          <pattern>.spec.ts           # one spec per pattern
          composition.spec.ts         # cross-pattern integration tests
    cognitive-loop/           # tick engine wiring the patterns (@celom/cognitive-loop)
      src/
        index.ts                      # public exports
        lib/
          cognitive-loop.ts           # tick engine
          topology.ts                 # topology builder
          defaults.ts                 # no-op pattern defaults
          domain-adapter.ts           # perceive/act boundary
          signal.ts                   # signal bus
          tick-trace.ts               # per-tick trace
          ablation.ts                 # ablation studies
  nx.json                     # Nx workspace config
  package.json                # root workspace
```

This is an [Nx](https://nx.dev) monorepo using Bun, TypeScript, Vite, and Vitest.

## License

Apache-2.0. See [LICENSE](LICENSE).
