# Neuro Patterns -- Agent Memory

## Project Context
- Library: "Neuro Patterns: Elements of Reusable Cognitive Architecture"
- GoF-style design pattern catalog derived from brain mechanisms, applied to neural model architectures and software
- TypeScript Nx monorepo with bun, Vite, Vitest
- Core package: `packages/neuro-patterns/`

## Implemented Patterns (as of 2026-02-15)
1. **Predictive Loop** (`predictive-loop.ts`) -- bidirectional cortical hierarchy, predict-error-update sweep
2. **Pandemonium Engine** (`pandemonium.ts`) -- parallel competition with InhibitionStrategy (winnerTakeAll, topK, softmax)
3. **Global Workspace Broadcast** (`global-workspace.ts`) -- specialists compete for workspace, winner broadcast to all
4. Base type system: `NeuralPattern<T>` with participants, collaborations, consequences, knownUses

## Ratified Implementation Roadmap
See `.claude/agent-memory/consensus-strategy.md` for full consensus document. Summary:
- **Pattern #5: Memory Consolidation Loop** -- MY Hippocampal Replay framing leads. ExperienceBuffer, ReplayStrategy, ConsolidationTarget. Substrate-independent interfaces (Deutsch constraint). Forward-compatible with future Narrative Self (Dennett).
- **Pattern #6: Heterophenomenological Observer** -- Dennett's skeptical telemetry. Includes modulation feedback interface (MY condition) bridging toward Neuromodulatory Dial.
- **Pattern #7: Adaptive Repertoire** -- Deutsch's error-correcting framing + MY Hebbian self-organization as primary DiversityStrategy. Homeostatic constraints included.

## Future Patterns (not yet scheduled)
- Narrative Self Aggregator (consumes Memory Consolidation output)
- Neuromodulatory Dial (meta-control; partially bridged by Observer's modulation feedback)
- Repertoire of Counterfactuals (requires memory + observer substrate)

## Architectural Principles (ratified consensus)
1. Substrate independence: memory/knowledge patterns specify transformations, not encodings
2. Composability: every new pattern specifies how it composes with existing ones
3. Anti-Cartesian: no centralized observer point or homunculus
4. Hard-to-vary: every component must be load-bearing
5. Neuroanatomical grounding: every pattern maps to identifiable brain circuits with citations

## Code Conventions (observed from existing implementations)
- Each pattern: interfaces + factory function (`createX`) + NeuralPattern descriptor constant + spec file
- Tests use Vitest globals (no imports for describe/it/expect)
- Files: `pattern-name.ts` + `pattern-name.spec.ts` in `packages/neuro-patterns/src/lib/`
- Exports via `src/index.ts`
- Single quotes, ES modules, strict TypeScript

## Pattern Catalog (v1 brainstorm, 10 patterns)
See `patterns-catalog.md` for full details.

## User Profile
- Building this library from scratch; interested in rigorous neuroscience-to-software mappings
- Wants non-obvious, well-established mechanisms (not just "neural network = network")
- Appreciates specificity: brain regions, circuits, dynamics, citations

## Team Structure
- 3-agent team: Damasio (neuroscience), Dennett (philosophy), Deutsch (epistemology)
- Coordinated by team-lead
- Consensus reached via alignment questions and Condorcet-style voting
