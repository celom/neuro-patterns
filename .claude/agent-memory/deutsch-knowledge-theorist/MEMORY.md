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
