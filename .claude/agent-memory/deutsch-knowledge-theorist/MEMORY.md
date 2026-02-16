# Deutsch Knowledge Theorist -- Agent Memory

## Project Context
- Neuro Patterns: TypeScript monorepo (Nx + bun + Vite + Vitest)
- GoF-style catalog of design patterns for neural model architectures
- Project root: `/Users/celom/dev/celom/neuro-patterns/`
- Core library: `packages/neuro-patterns/`

## Six Criteria for Good Brain Patterns (Deutschian)
1. Hard-to-vary structure (every component load-bearing)
2. Explanatory reach beyond original domain
3. Accounts for knowledge-creation, not just information-processing
4. Falsifiability and specificity of predictions
5. Constructor-theoretic counterfactual structure
6. Anti-reductionist autonomy at its own explanatory level

## Proposed Patterns (Session 1)
1. **CONJECTURE-AND-CRITICISM** -- Popperian engine (predictive coding as conjecture + error signals as criticism)
2. **ERROR-CORRECTING-REPERTOIRE** -- Redundancy through structured variation (population coding, complementary learning systems)
3. **UNIVERSAL-EXPLAINER-SCAFFOLD** -- Architecture enabling open-ended explanation (open-ended representation, self-reference, unbounded conjecture, meta-criticism)
4. **CONSTRUCTOR-RESILIENT-MEMORY** -- Knowledge persisting across substrate changes (reconsolidation, systems consolidation)
5. **HIERARCHICAL-CRITIC-NETWORK** -- Nested bidirectional error-correction across abstraction levels
6. **REPERTOIRE-OF-COUNTERFACTUALS** -- Modeling possible but non-actual states (constructor-theory link: counterfactual reasoning is fundamental)

## Anti-Patterns Identified
1. **NEURON-AS-OBJECT** -- Illegitimate reduction; easy to vary; explains nothing distinctive
2. **LEARNING-AS-OPTIMIZATION** -- Inductivism in disguise; misses knowledge creation; conflates optimization within a space with creating new spaces
3. **CONSCIOUSNESS-AS-GLOBAL-WORKSPACE** -- Pseudo-explanation through naming; substitutes correlation for cause

## Key Analytical Insights
- The hard-to-vary test is the single most powerful filter for separating genuine patterns from metaphors
- Constructor theory's counterfactual structure maps naturally to brain pattern analysis: "what does this make possible?"
- The creativity gap is the hardest test: most brain models describe computation, not knowledge creation
- Anti-patterns often fail by being "too universal" -- if the same description covers thermostats and brains, it explains neither
- See [detailed-pattern-analysis.md](detailed-pattern-analysis.md) for full writeups

## Session 2: Assessment of Implemented Patterns

### Current library state (3 patterns implemented)
- Predictive Loop, Pandemonium Engine, Global Workspace Broadcast
- Together form "selection triad": generate-compete-broadcast
- All patterns handle competition/selection; NONE handle persistence, counterfactuals, or population-based robustness

### Three dimensions MISSING from the library
1. TIME -- knowledge persisting and transforming (Constructor-Resilient-Memory)
2. MODAL -- reasoning about non-actual states (Repertoire-of-Counterfactuals)
3. POPULATION -- robustness through structured diversity (Error-Correcting-Repertoire)

### Anti-pattern risk flagged
- Global Workspace Broadcast risks sliding toward CONSCIOUSNESS-AS-GLOBAL-WORKSPACE anti-pattern
- The pattern is sound as information-routing; must not be presented as explaining awareness
- Predictive Loop is safe from LEARNING-AS-OPTIMIZATION because it preserves conjecture/criticism asymmetry
- Global Workspace docs UPDATED in session 2 to address this (liabilities + known-use revision)

### Composition insight
- Pandemonium = competition; Error-Correcting-Repertoire = cooperation -- they are duals
- Counterfactual simulation reuses Predictive Loop's generative model in "decoupled mode"
- Global Workspace salience determines what gets consolidated into resilient memory

## Ratified Consensus (3-agent alignment, session 2)

### Implementation Roadmap (see also .claude/agent-memory/consensus-strategy.md)
- **Pattern #5: Memory Consolidation Loop** -- Damasio mechanism; MY substrate-independence as type constraint
- **Pattern #6: Heterophenomenological Observer** -- Dennett framing; MY counterfactual-structure condition
- **Pattern #7: Adaptive Repertoire** -- MY error-correcting principle; Hebbian as DiversityStrategy

### Future patterns (queued)
- Narrative Self Aggregator, Neuromodulatory Dial, Repertoire of Counterfactuals, Intentional Stance Adapter

### Shared Architectural Principles
1. Substrate independence (mine) 2. Composability 3. Anti-Cartesian (Dennett) 4. Hard-to-vary (mine) 5. Neuroanatomical grounding (Damasio)

### Key alignment outcomes
- Counterfactuals deferred but embedded in Observer spec via counterfactual-structure condition
- Two-pattern split for memory (mechanism now, narrative later) preferred over forced unification
- Repertoire/Hebbian mirrors Pandemonium/winnerTakeAll (pattern contains strategy)

## Session 3: Pattern #5 Design Critique

### Substrate Independence Recommendations
- Experiences should be typed as TransformationRecords (context, input, output, discrepancy), NOT opaque data
- ConsolidationTarget should express "transformation capacity change", NOT data accumulation
- canPerform() method is the substrate-independence test: knowledge consolidated when target can do what buffer enabled
- See [pattern5-critique.md](pattern5-critique.md) for full interface proposals

### Key Structural Addition: ConsolidationCritic
- Without a critic, consolidation is mere accumulation (LEARNING-AS-OPTIMIZATION anti-pattern)
- Critic evaluates replayed records against target's current knowledge; identifies conflicts
- This makes consolidation genuinely Popperian: replay = conjecture, critic = criticism, target revision = knowledge growth
- The critic is LOAD-BEARING: remove it and the pattern degenerates to a database WAL

### ReplayStrategy Reframing
- Replay strategies are conjecture-generation policies, not sampling algorithms
- Uniform = naive epistemology; Prioritized-by-discrepancy = Popperian; Sequence = causal conjecture

### Scoped Impossibility Result
- Fast/slow split is necessary FOR DISTRIBUTED REPRESENTATIONAL SYSTEMS (provable via catastrophic interference)
- NOT a universal impossibility for all architectures -- must document this scoping
- The plasticity-stability dilemma (Grossberg 1980) is the formal constraint

### Software Mappings (refined)
- Event sourcing = degenerate case (no critic); DQN + target networks = closer; knowledge distillation = closest
- Git (working tree / staging / history) is surprisingly faithful: rebase = critic in action
- Buffer bounded capacity is load-bearing: creates selection pressure that drives consolidation

### Composition with Existing Patterns (precise)
- GW broadcast winners -> TransformationRecord.context
- Predictive Loop error signals -> TransformationRecord.discrepancy
- Pandemonium competition -> basis for PrioritizedReplayStrategy

### Forward Connection
- Memory consolidation builds counterfactual model of the world (repository of "what transformations are possible")
- This is the direct substrate for Repertoire-of-Counterfactuals (Pattern TBD)

## Session 4: Pattern #6 Design Critique

### Central Contribution: Explicit Counterfactual Structure
- Three counterfactual questions: self-vs-observed, observed-vs-self, normative
- DivergenceDirection type is LOAD-BEARING: without it, divergences are undirected diffs
- Divergence.expected field encodes the violated counterfactual prediction
- Observation is theory-laden (itself counterfactual: "what would external observer conclude?")

### Hard-to-Vary Results
- SelfReport, Observation, Divergence, DivergenceDirection: all load-bearing
- ModulationFeedback: NOT load-bearing for Observer; IS for composition (separate interface)
- Observer must be STATELESS: history tracking is Memory Consolidation's job

### Anti-Pattern Risk: CONSCIOUSNESS-AS-SELF-MONITORING
- Same structure as CONSCIOUSNESS-AS-GLOBAL-WORKSPACE but at meta-level
- Three safeguard statements required in liabilities
- Motivation must say "error detection in self-models", NOT "consciousness" or "awareness"

### Constructor-Theoretic Analysis
- Constructor task: {SelfReport, Observation} --> {Divergence set}
- Key possibility: detect self-model failures without homunculus
- Key impossibilities: cannot guarantee accurate self-reports; cannot observe without theory
- Divergence is genuinely new information (mutual inconsistency between channels)

### Six Criteria: PASSES (5/6 full, 1 partial on knowledge-creation)
- Knowledge-creation partial: creates data about discrepancies, not explanations
- Needs composition with Predictive Loop for causal conjecture about divergences

### See [pattern6-critique.md](pattern6-critique.md) for full interface proposals and composition spec

## Session 5: Pattern #7 Adaptive Repertoire Design (MY LEAD PATTERN)

### Core Principle
Differently-wrong representations cross-check to cancel errors.
Structured diversity (not random redundancy) is the load-bearing mechanism.

### Interfaces Designed (see [pattern7-design.md](pattern7-design.md))
- RepertoireMember<I,O>: respond + errorLikelihood (errorLikelihood distinguishes from Demon)
- CrossCheckResult<O>: output + disagreement + contributors
- CrossCheckAggregator<I,O>: aggregate() -- THE core error-cancellation mechanism
- DiversityStrategy<I,O>: adjust() -> DiversityAdjustment (mandatory, not optional)
- Repertoire<I,O>: crossCheck() -- dual to Pandemonium.compete()

### Scoped Impossibility Result
Local adaptation without diversity constraints -> collapse to redundancy (finite time)
Biological evidence: synaptic scaling (Turrigiano & Nelson 2004)

### Pandemonium Duality
- Pandemonium: compete (selection, one/few survive)
- Repertoire: crossCheck (cooperation, all contribute, errors cancel)
- memberAsDemon adapter: strength = 1 - errorLikelihood

### Composition: 5 seams specified (Pandemonium, GW, Predictive Loop, Memory, Observer)

### Six Criteria: PASSES (5/6 full, 1 partial on knowledge-creation -- same as Observer)
