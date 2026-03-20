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

## Anti-Patterns Identified
1. **NEURON-AS-OBJECT** -- Illegitimate reduction; easy to vary
2. **LEARNING-AS-OPTIMIZATION** -- Inductivism in disguise; misses knowledge creation
3. **CONSCIOUSNESS-AS-GLOBAL-WORKSPACE** -- Pseudo-explanation through naming
4. **CONSCIOUSNESS-AS-SELF-MONITORING** -- Same at meta-level (flagged for Observer)

## Key Analytical Insights
- Hard-to-vary test is single most powerful filter for patterns vs metaphors
- Constructor theory's counterfactual structure maps naturally to brain pattern analysis
- Creativity gap is the hardest test: most brain models describe computation, not knowledge creation
- Anti-patterns fail by being "too universal" -- same description covers thermostats and brains
- Pandemonium = competition; Repertoire = cooperation -- they are duals

## Pattern Design History (see topic files for details)
- [detailed-pattern-analysis.md](detailed-pattern-analysis.md) -- Session 1-2 pattern proposals and assessment
- [pattern5-critique.md](pattern5-critique.md) -- Memory Consolidation substrate-independence critique
- [pattern6-critique.md](pattern6-critique.md) -- Observer counterfactual-structure conditions
- [pattern7-design.md](pattern7-design.md) -- Adaptive Repertoire (MY lead pattern) full design
- [pattern10-design.md](pattern10-design.md) -- Counterfactual Engine (MY second lead) full design
- [pattern10-11-critique.md](pattern10-11-critique.md) -- Implementation critique for #10 and #11

## Patterns #5-7: Key Conditions (all implemented)
- #5: ConsolidationCritic load-bearing; replay strategies are conjecture-generation policies
- #6: Stateless observer; counterfactual structure via three questions; anti-consciousness-claiming
- #7: crossCheck dual to compete; errorLikelihood distinguishes from Demon; DiversityStrategy mandatory

## Patterns #8-9: Conditions Applied (all implemented)
- #8 (Dial): Hard-to-vary -- tonic/phasic duality + cross-channel interactions load-bearing
- #9 (Narrative Self): Substrate-independent -- editorial operates on structure not content of T

## Session 7: Pattern #10 and #11 Implementation Critique

### Pattern #10 Status: No spec exists (file not found). Write from scratch.

### Critical Design Decisions for #10
- No `actual` field on Intervention -- it is a transformation, not a specific-state-operation
- Decoupling test: simulate() must NOT call update() -- THE architectural invariant
- maxScenarios prevents Armchair Philosopher anti-pattern
- Impossibility result: cannot self-validate counterfactuals without empirical grounding
- Hippocampus dual role: fast encoder (Pattern #5) AND simulation engine (Pattern #10)

### Five Conditions for Pattern #11 (Intentional Stance Adapter)
1. **StanceApplicabilityTest**: structural criterion for when stance is appropriate (not "everything")
2. **Evidential provenance**: `attributedBy` + `evidenceBasis` on all beliefs/desires
3. **Comparative stance scoring**: auto-demote when intentional stance scores worse than design stance
4. **Bidirectional counterfactualStance()**: forward (behavior->beliefs) AND backward (beliefs->behavior)
5. **Somatic attribution from BehaviorTap only**: inferred, never direct internal access

### Non-Load-Bearing in #11 (implementation hints only)
- MentalizingStrategy ('simulation' | 'schema') -- neuroanatomical detail
- Specific inference strategy factory functions

### Composition Between #10 and #11
- counterfactualStance() bridge: bidirectional (Engine->Adapter and Adapter->Engine)
- Joint Observer: triangulation between counterfactual stance and actual stance predictions
- Missing seam flagged: Adapter wrapping Repertoire (future, not launch)

### Implementation Order: #10 FIRST
1. #11 depends on #10 (counterfactualStance requires Engine), not vice versa
2. #10 bridges use existing PredictiveLayer
3. Counterfactuals more fundamental than stance attribution

### 25 Tests for #10 Spec (see [pattern10-11-critique.md](pattern10-11-critique.md) for full list)
Groups: Intervention/Scenario (4), DecoupledSimulator (3), Generators (5), Evaluator (3),
Engine (4), Composition bridges (4), Descriptor (2)

## Session 8-9: Appraisal Transducer Critique + Re-Assessment (2026-02-18)
- Proposed Pattern #12: Initially REJECTED -> upgraded composition recipe -> CONCEDED (0→1) after consensus
- Round 1: dimensions freely interchangeable, autonomy fails
- Round 2: Damasio counter -- dimensions are anatomical projections (BLA->VTA=DA, CeA->LC=NE, etc.)
- My response: partially satisfies hard-to-vary, BUT these are ModulatorDrive instances (Pattern #8)
- Final verdict: Conceded after Damasio 2-Dennett 1 approval. Novel contribution is CONSTRAINT (anti-Cartesian discipline at sensory boundary), not novel mechanism. Acceptable per hard-to-vary criterion because constraint enforcement IS load-bearing.
- Steelmanned #12 scores: 5 HARD, 2 MEDIUM, 1 SOFT, 1 FAIL (borrowed participants)
- Key meta-principle: neuroanatomical arguments CAN convert soft dimensions to hard ones
- IMPLEMENTED as "Afferent Transducer" (renamed per Dennett's condition)
- See [appraisal-transducer-critique.md](appraisal-transducer-critique.md) for full analysis

## Session 10: Predictive Loop Critique (2026-03-08)
- Pattern #2 fails hard-to-vary: single sweep is non-load-bearing, context ignored, layers require escape hatch
- Position: extend with iterative settling (SettlingConfig), context-dependent predict(), optional ReadableLayer
- Key argument: settling IS the phenomenon, not implementation detail (sorting analogy)
- Constructor-theoretic: single pass does not achieve the claimed transformation (local consistency)
- See [predictive-loop-critique.md](predictive-loop-critique.md) for full analysis

## Session 11: Consolidation Persistence (2026-03-20)
- Decision: inject StorageBackend into ConsolidationTarget factory (Proposal B)
- Rejected: extending DomainAdapter with save/load (Proposal A)
- Key principle: constructor self-preservation is constitutive, not environmental
- Error-correction must be co-located with persistence
- See [consolidation-persistence-analysis.md](consolidation-persistence-analysis.md) for full analysis

## Shared Architectural Principles
1. Substrate independence (mine) 2. Composability 3. Anti-Cartesian (Dennett)
4. Hard-to-vary (mine) 5. Neuroanatomical grounding (Damasio)
