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

A diverse population of cooperative members each contribute a weighted output. A cross-check aggregator combines them so that uncorrelated errors cancel, while a diversity strategy prevents groupthink collapse. The dual of competitive selection: where Pandemonium asks "which one is best?", the Repertoire asks "what do they agree on?"

**Think of it like:** A jury deliberation. Each juror has their own biases and blind spots, but if their errors are independent, the majority vote is more reliable than any individual. The key is maintaining diversity -- if all jurors read the same news source, the ensemble advantage disappears.

**Real-world uses:** Population coding in V1 (Pouget et al. 2000), motor cortex population vectors (Georgopoulos et al. 1986), Random Forests (Breiman 2001), error-correcting codes (Shannon/Hamming), Byzantine fault tolerance.

### Neuromodulatory Dial

Four-channel gain modulation (dopamine, norepinephrine, acetylcholine, serotonin) that reconfigures the operating parameters of all other patterns without carrying specific content. Each channel has tonic (slow baseline) and phasic (fast transient) dynamics, cross-channel interaction rules, and homeostatic drift toward set-points.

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

Wraps any subsystem and attributes beliefs, desires, and intentions to it from observed behavior, enabling prediction via the rationality assumption. When predictions fail, the adapter mechanically demotes through Dennett's stance hierarchy (intentional → design → physical). Purely observational -- the adapter has no side effects on the wrapped system.

**Think of it like:** A wildlife biologist watching a crow and saying "it *wants* the food and *believes* the stick can reach it." The biologist doesn't claim the crow has a philosophy degree -- but the belief-desire framework predicts the crow's next move better than describing its neurons. If the framework stops working, the biologist falls back to describing the crow's mechanisms.

**Real-world uses:** Dennett's intentional stance (1987), Theory of Mind in social neuroscience (Saxe & Kanwisher 2003), BDI agent architecture (Bratman 1987; Rao & Georgeff 1995), multi-agent modeling with interactive POMDPs (Gmytrasiewicz & Doshi 2005).

### Afferent Transducer

Translates raw sensory input into pattern-native signals through independent appraisal dimension checks (valence, arousal, novelty, goal-relevance, conflict). Each check maps to a specific nucleus-to-modulator projection pathway, producing an appraisal profile that routes to downstream patterns without cross-dimensional access.

**Think of it like:** A border checkpoint with five independent inspectors -- each stamps the package for one dimension (dangerous? urgent? novel? relevant? conflicting?) without seeing each other's stamps. Only after all stamps are collected does the routing clerk decide where to send the package.

**Real-world uses:** Scherer's Component Process Model (2009), LeDoux's dual-route amygdala processing (1996), Damasio's somatic marker hypothesis (1994), Craig's interoceptive inference (2009), Ochsner & Gross reappraisal (2005).

## Composition

The patterns compose. This is not an accident -- it's a design principle. Every pattern specifies how it wires to the others, and the library validates these compositions with integration tests (26 composition seams tested).

A full pipeline might look like:

```
Adaptive Repertoire  →  Pandemonium Engine  →  Global Workspace  →  Memory Consolidation  →  Predictive Loop
  (train diverse          (select the best       (broadcast to          (buffer & replay         (refine internal
   population)              contender)             all modules)           over time)               model)
```

With the **Neuromodulatory Dial** adjusting operating parameters across all patterns, the **Narrative Self Aggregator** constructing revisable identity from memory traces, the **Repertoire of Counterfactuals** exploring hypothetical alternatives through decoupled simulation, the **Intentional Stance Adapter** attributing beliefs and desires to any subsystem, the **Afferent Transducer** translating raw input into appraisal-routed signals, and the **Heterophenomenological Observer** monitoring everything for self-report / observation divergence.

Validated composition seams include:

- **Competition → Broadcast:** Pandemonium winners feed into Global Workspace ignition
- **Broadcast → Buffering:** Workspace broadcasts are encoded into the experience buffer
- **Buffering → Learning:** Consolidated replays train the predictive hierarchy
- **Nursery → Arena:** Repertoire members graduate into Pandemonium demons via `memberAsDemon()`
- **Observer → Any subsystem:** Divergence detection and modulation feedback compose with all patterns
- **Temporal decoupling:** Early broadcasts influence later learning through memory replay
- **Dial → All patterns:** Gain functions bridge modulatory channels to pattern parameters (DA→temperature, NE→precision, ACh→learning rate, 5-HT→temporal window)
- **Memory → Narrative:** Consolidation buffer traces feed into narrative segmentation and editorial reconstruction
- **Narrative → Observer:** Coherence scores become self-reports for confabulation detection
- **Narrative → Consolidation:** Narrative reconstruction triggered during offline replay
- **Predictive Loop → Counterfactuals:** Trained layers serve as decoupled simulators (predict without update)
- **Counterfactuals → Memory:** High-contrastive outcomes become high-priority traces for consolidation
- **Narrative → Counterfactuals:** Episode boundaries serve as branch points for hypothetical scenarios
- **Observer → Counterfactuals:** Divergence magnitudes drive error-based scenario generation
- **Dial → Counterfactuals:** DA modulates exploration breadth for scenario generation
- **Intentional Stance → Observer:** Prediction accuracy as self-report for divergence detection
- **Intentional Stance + Counterfactuals:** Adapter interprets simulated (counterfactual) behavior
- **Intentional Stance wraps Pandemonium:** BehaviorTap observes competition outcomes without side effects
- **Transducer → Dial → Predictive Loop:** Arousal drives NE, NE modulates precision
- **Transducer → Global Workspace:** Salience-gated broadcast via appraisalAsBroadcast
- **Transducer → Pandemonium:** Appraisal modulates demon strengths
- **Dial ↔ Transducer:** Bidirectional gain modulation
- **Transducer → Observer:** Drafts as self-reports for divergence detection

## Pattern format

Each pattern follows a consistent template:

| Field | Description |
|---|---|
| **Name** | A concise, memorable identifier |
| **Intent** | The problem the pattern solves |
| **Motivation** | The forces that make it necessary |
| **Participants** | The roles each component plays |
| **Collaborations** | How participants interact at runtime |
| **Consequences** | Benefits and liabilities (trade-offs) |
| **Known Uses** | Real-world models and papers |
| **Related Patterns** | Connections to other patterns in the catalog |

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

# build
bunx nx build neuro-patterns

# test (268 tests across 14 spec files + composition tests)
bunx nx test neuro-patterns

# lint & typecheck
bunx nx run-many -t lint test build typecheck
```

## Project structure

```
neuro-patterns/
  packages/
    neuro-patterns/           # core library
      src/
        lib/
          neural-pattern.ts           # base NeuralPattern<T> type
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
          composition.spec.ts         # cross-pattern integration tests
          use-case-student-assistant.spec.ts           # isolated use-case tests
          use-case-student-assistant-evolution.spec.ts # temporal evolution tests
  nx.json                     # Nx workspace config
  package.json                # root workspace
```

This is an [Nx](https://nx.dev) monorepo using TypeScript, Vite, and Vitest.

## License

MIT
