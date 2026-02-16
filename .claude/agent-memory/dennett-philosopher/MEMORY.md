# Dennett Philosopher Agent Memory

## Project: Neuro Patterns
Library cataloging design patterns for neural model architectures (GoF-style).
Monorepo: Nx + bun + TypeScript + Vite + Vitest.
Core package: `packages/neuro-patterns/`

## Implemented Patterns (as of 2026-02-16)
1. **Predictive Loop** (`predictive-loop.ts`) - hierarchy of predict/error/update layers
2. **Pandemonium Engine** (`pandemonium.ts`) - competing demons, lateral inhibition (winnerTakeAll, topK, softmax)
3. **Global Workspace Broadcast** (`global-workspace.ts`) - specialists compete for shared workspace; winner broadcast to all
4. **Memory Consolidation Loop** (`memory-consolidation.ts`) - fast buffer + replay strategies + slow consolidation
5. **Heterophenomenological Observer** (`heterophenomenological-observer.ts`) - skeptical telemetry, divergence detection, modulation feedback
6. **Adaptive Repertoire** (`adaptive-repertoire.ts`) - cooperative population coding, cross-check aggregation
7. **Neuromodulatory Dial** (`neuromodulatory-dial.ts`) - four-channel gain modulation (DA/NE/ACh/5-HT)
8. **Narrative Self Aggregator** (`narrative-self.ts`) - event-sourced identity, Multiple Drafts model

## Design Proposals (reviewed 2026-02-16)
- **Pattern #10: Repertoire of Counterfactuals** (Deutsch lead) - anti-Cartesian review complete
  - PASSES with caveats: GenerationContext assembly must be mechanical, maxScenarios pruning by contrastive value only
  - Missing anti-pattern: "The Unfalsifiable Counterfactual" (zero-contrast scenarios)
  - Spec file does NOT exist on disk -- needs to be written with 7 anti-Cartesian tests
  - Implementation order: #10 FIRST, then #11
- **Pattern #11: Intentional Stance Adapter** (MY lead) - full design in `intentional-stance-design.md`
  - Added anti-pattern #6: "Stance-Dependent Controller"
  - Added Rationalizer failure signal and demotion trigger spec
  - Made counterfactualStance() polymorphic over live/simulated behavior source
  - Test plan: 28 tests (up from 26)

## Architectural Principles (team consensus)
1. **Substrate independence** (Deutsch): memory/knowledge patterns specify transformations, not encodings
2. **Composability** (all): every new pattern specifies how it composes with existing ones
3. **Anti-Cartesian** (mine): no centralized observer point or homunculus
4. **Hard-to-vary** (Deutsch): every component must be load-bearing
5. **Neuroanatomical grounding** (Damasio): every pattern maps to identifiable brain circuits

## Key Philosophical Clarifications
- The Heterophenomenological Observer is NOT a homunculus -- competence without comprehension at meta-level
- The Intentional Stance Adapter is NOT giving systems "real" beliefs -- it PROJECTS beliefs as prediction strategy
- BehaviorTap is read-only to enforce anti-Cartesian invariant at the type level
- When stance prediction diverges from behavior, the STANCE is wrong, not the system

## Pattern Catalog
See `pattern-catalog.md` for full composability map.

## Key Philosophical Mappings
- Intentional Stance -> Strategy pattern + standardized state protocol + BehaviorTap (read-only)
- Multiple Drafts -> event-driven, eventually consistent, parallel processing
- Competence w/o Comprehension -> pure functions, narrow pipeline stages
- Pandemonium -> actor model, competing processes, auction-based selection
- Heterophenomenology -> observability layers, structured telemetry with skepticism
- Narrative Self -> event sourcing, audit trails, explainability
- Free-floating Rationales -> interpretability tools, ablation studies

## Composability Thesis
Intelligence should be distributed, emergent, and observable -- never centralized, intrinsic, or opaque.

## Team Dynamics
- Damasio agent: neuroscience grounding, mechanism-focused, strong on biological plausibility
- Deutsch agent: epistemology, substrate independence, constructor theory, error-correction
- My role: philosophical coherence, anti-Cartesian vigilance, narrative/interpretation patterns
- Good cross-agent synthesis achieved; Rapoport's Rules work well for alignment
