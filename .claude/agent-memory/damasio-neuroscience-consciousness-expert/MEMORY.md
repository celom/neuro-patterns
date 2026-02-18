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

## Implemented Patterns (continued)
5. **Memory Consolidation Loop** (`memory-consolidation.ts`)
6. **Heterophenomenological Observer** (`heterophenomenological-observer.ts`)
7. **Adaptive Repertoire** (`adaptive-repertoire.ts`)
8. **Neuromodulatory Dial** (`neuromodulatory-dial.ts`) -- MY lead pattern
9. **Narrative Self Aggregator** (`narrative-self.ts`)

## Proposed New Pattern (grounding provided 2026-02-18)
- **Pattern #12: Appraisal Transducer** (MY lead) -- see `pattern-12-appraisal-transducer-grounding.md`
  - Key circuits: BLA/CeA (valence/arousal), anterior insula (interoceptive integration), OFC (goal-relevance), dACC (conflict/salience), PFC (cognitive reappraisal)
  - MY key contributions: somatic marker hypothesis as anti-Cartesian grounding (body-loop evaluation is mechanical, not interpretive); Scherer's Component Process Model maps to ordered AppraisalCheck array
  - Critical constraint: each AppraisalCheck is a pure function (no interpretation, no access to other checks)
  - Critical constraint: SignalRouter maps dimensions to pattern-native signals (like GainFunction -- no interpretive power)
  - Critical constraint: InteractionRules model reappraisal (PFC modifying amygdala output) bidirectionally
  - Primary composition seam: Transducer --> Dial (fills missing stimulus-driven ModulatorDrives)
  - TARS demo revealed the gap; LLM inner voice is a homunculus (demo-acceptable, pattern-violating)

## Completed Patterns (neuroanatomical grounding provided)
- **Pattern #10: Repertoire of Counterfactuals** (Deutsch lead) -- see `patterns-10-11-grounding.md`
  - Key circuits: hippocampal preplay/prospective coding, DMN simulation, PFC model-based planning, OFC counterfactual valuation
  - MY key contributions: reality monitoring via source tagging (Simons et al. 2008), four Dial gain functions (DA→breadth, ACh→generativity, 5-HT→depth, NE→focus), somatic markers in counterfactual regret
  - Critical constraint: SimulationEngine is categorically different from ReplayStrategy (generation vs selection)
  - Critical constraint: EvaluationFunction is mandatory (OFC grounding; no unvalued counterfactuals)
  - Critical constraint: immutable source tag prevents confabulation (mPFC reality monitoring)
- **Pattern #11: Intentional Stance Adapter** (Dennett lead) -- see `patterns-10-11-grounding.md`
  - Key circuits: rTPJ perspective-taking, mPFC self/other, STS action understanding, ACCg social prediction error
  - MY key contributions: somatic marker hypothesis applied to mentalizing (embodied simulation, "as-if" body loop), four Dial gain functions (DA→depth, 5-HT→richness, NE→stance complexity via inverted-U, ACh not specified)
  - Critical constraint: attribution must be revisable (TPJ continuous updating)
  - Critical constraint: no direct access to target's internal states (all inference)
  - Critical constraint: self-other distinction is load-bearing (mPFC damage produces egocentric projection)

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
