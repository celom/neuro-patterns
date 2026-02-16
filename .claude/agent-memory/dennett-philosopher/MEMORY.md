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
6. Global Workspace docs updated with Cartesian Theater warning in liabilities

## Adaptive Repertoire Design (Pattern #7) -- IN PROGRESS
See `adaptive-repertoire-design.md` for full analysis.
Key decisions: rename CrossCheckAggregator -> AggregationStrategy; dual interfaces mirror Pandemonium;
DiversityStrategy is load-bearing (no Pandemonium counterpart); two anti-patterns (Potemkin Ensemble, Committee Chair);
nursery-to-arena composition via asDemon() bridge function.

## Ratified Consensus Roadmap
See also: `.claude/agent-memory/consensus-strategy.md` (team-lead's full document)

**Future patterns (not yet scheduled):**
- Narrative Self Aggregator (mine) - consumes Memory Consolidation Loop
- Neuromodulatory Dial (Damasio) - meta-control, regime switching
- Repertoire of Counterfactuals (Deutsch) - modal reasoning
- Intentional Stance Adapter (mine) - belief-desire-act wrapper

## Architectural Principles (team consensus)
1. **Substrate independence** (Deutsch): memory/knowledge patterns specify transformations, not encodings
2. **Composability** (all): every new pattern specifies how it composes with existing ones
3. **Anti-Cartesian** (mine): no centralized observer point or homunculus
4. **Hard-to-vary** (Deutsch): every component must be load-bearing
5. **Neuroanatomical grounding** (Damasio): every pattern maps to identifiable brain circuits

## Key Philosophical Clarification (from alignment session)
The Heterophenomenological Observer is NOT a homunculus. A homunculus "watches and understands" (circular pseudo-explanation). The Observer is a data collection and divergence detection mechanism -- competence without comprehension applied to the meta-level.

## Pattern Catalog (10 Originally Brainstormed)
See `pattern-catalog.md` for full details and composability map.

## Key Philosophical Mappings
- Intentional Stance -> Strategy pattern + standardized state protocol
- Multiple Drafts -> event-driven, eventually consistent, parallel processing
- Competence w/o Comprehension -> pure functions, narrow pipeline stages
- Pandemonium -> actor model, competing processes, auction-based selection
- Heterophenomenology -> observability layers, structured telemetry with skepticism
- Narrative Self -> event sourcing, audit trails, explainability
- Free-floating Rationales -> interpretability tools, ablation studies
- User Illusion -> Facade pattern with epistemological self-awareness

## Composability Thesis
Intelligence should be distributed, emergent, and observable -- never centralized, intrinsic, or opaque.

## Team Dynamics
- Damasio agent: neuroscience grounding, mechanism-focused, strong on biological plausibility
- Deutsch agent: epistemology, substrate independence, constructor theory, error-correction
- My role: philosophical coherence, anti-Cartesian vigilance, narrative/interpretation patterns
- Good cross-agent synthesis achieved; Rapoport's Rules work well for alignment
