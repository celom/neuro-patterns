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

## Design Proposals
- **Patterns #10-11**: IMPLEMENTED (see consensus-strategy.md)
- **Pattern #12: Afferent Transducer** (proposed 2026-02-18) - anti-Cartesian review complete
  - PASSES with conditions: rename from "Appraisal" to "Afferent/Sensory", multiple drafts mandatory, dimension independence enforced
  - Key insight: transduction != appraisal. Dimensions are parallel stupid channels, not a comprehending evaluator
  - Must emit SignalDraft[] not single signal set (Multiple Drafts at the sensory level)
  - Gain hooks for Dial modulation are load-bearing (top-down attention on early processing)
  - Anti-patterns: The Appraiser (cross-dimensional access), The Singleton Interpretation, The Omniscient Sensor
  - Direction-of-fit distinction from Intentional Stance: Transducer is world-to-mind (causal), Stance is mind-to-world (interpretive)
  - Composition: bidirectional Dial<->Transducer, Transducer->Pandemonium, Transducer->GW, Observer->Transducer
  - TARS demo code at `packages/demo-tars/src/pipeline/create-tars-pipeline.ts` is the reference implementation
  - Full critique in `pattern-12-critique.md`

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
