# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Neuro Patterns is a TypeScript library cataloging design patterns for cognitive architecture, in the style of the Gang of Four. Each pattern is grounded in identifiable brain circuits (with citations), mapped to software analogues, and designed for formal composition. Patterns are developed through a three-agent consensus process (Damasio/neuroscience, Dennett/philosophy, Deutsch/epistemology).

### Implemented Patterns

| # | Pattern | Module | Role |
|---|---------|--------|------|
| 1 | Neural Pattern | `neural-pattern.ts` | Base type: participants, collaborations, consequences, knownUses |
| 2 | Predictive Loop | `predictive-loop.ts` | Vertical error-correction: top-down predictions, bottom-up errors |
| 3 | Pandemonium Engine | `pandemonium.ts` | Horizontal competition: demons bid, inhibition resolves |
| 4 | Global Workspace Broadcast | `global-workspace.ts` | Information integration: salience competition, broadcast to all |
| 5 | Memory Consolidation Loop | `memory-consolidation.ts` | Temporal persistence: fast buffer, selective replay, slow consolidation |
| 6 | Heterophenomenological Observer | `heterophenomenological-observer.ts` | Meta-level monitoring: self-reports vs observations, divergence detection |
| 7 | Adaptive Repertoire | `adaptive-repertoire.ts` | Cooperative population coding: differently-wrong members cross-check to cancel errors |
| 8 | Neuromodulatory Dial | `neuromodulatory-dial.ts` | Four-channel gain modulation: DA/NE/ACh/5-HT cross-cutting meta-control |
| 9 | Narrative Self Aggregator | `narrative-self.ts` | Event-sourced identity: episode segmentation, editorial strategies, Multiple Drafts |
| 10 | Repertoire of Counterfactuals | `counterfactual-engine.ts` | Decoupled modal reasoning: interventions, simulation without update, contrastive ranking |
| 11 | Intentional Stance Adapter | `intentional-stance.ts` | Attributed belief-desire interface: behavior observation, stance demotion |
| 12 | Afferent Transducer | `afferent-transducer.ts` | Sensory boundary: independent dimension checks, appraisal routing |

All modules live in `packages/neuro-patterns/src/lib/`. Integration tests in `composition.spec.ts` validate cross-pattern composition.

### Architectural Principles

1. **Substrate independence** — knowledge defined by transformability, not encoding
2. **Composability** — every new pattern specifies composition with existing ones
3. **Anti-Cartesian** — no centralized observer or homunculus
4. **Hard-to-vary** — every component load-bearing
5. **Neuroanatomical grounding** — maps to identifiable brain circuits with citations

## Build System

This is an Nx monorepo using bun as the package manager. All tasks are run through Nx.

```sh
bun install              # install dependencies
bunx nx build neuro-patterns    # build the library
bunx nx test neuro-patterns     # run tests
bunx nx lint neuro-patterns     # lint
bunx nx typecheck neuro-patterns # type-check
bunx nx run-many -t lint test build typecheck  # run all CI targets
```

To run a single test file:
```sh
bunx vitest run packages/neuro-patterns/src/lib/predictive-loop.spec.ts
```

**Note:** Tests must run through Nx (`bunx nx test`) or from the package directory — running bare `bunx vitest run` from the repo root won't inject Vitest globals.

## Architecture

- **Monorepo root** -- Nx workspace config (`nx.json`), shared tsconfig (`tsconfig.base.json`), root eslint config
- **`packages/neuro-patterns/`** -- core library; entry point at `src/index.ts`, re-exports from `src/lib/`
- Libraries build as ES modules via Vite in library mode (`vite.config.mts`)
- Tests use Vitest with globals enabled (no need to import `describe`/`it`/`expect`); test files use `*.spec.ts` convention
- New packages go in `packages/` and are auto-discovered by Nx plugins

## TypeScript

- Strict mode with `noUnusedLocals`, `noImplicitReturns`, `noImplicitOverride`
- Module system: `nodenext` resolution, ES2022 target
- Custom import condition `@neuro-patterns/source` enables source-level imports between workspace packages during dev

## Code Style

- Prettier with `singleQuote: true`
- ESLint extends `@nx/eslint-plugin` flat configs; enforces `@nx/enforce-module-boundaries`

## Code Conventions

- Factory functions: `createX()` pattern (e.g. `createPredictiveHierarchy`, `createRepertoire`)
- Pattern descriptors: `NeuralPattern<TParticipants>` type with participants, collaborations, consequences, knownUses
- Each pattern module exports: interfaces, factory function(s), and a `NeuralPattern` descriptor constant
- Tests: Vitest with globals enabled, `*.spec.ts` convention, colocated with source

## Agent Memory

Three-agent consensus process stores design rationale and roadmap in `.claude/agent-memory/`:
- `consensus-strategy.md` — ratified roadmap and shared principles
- `damasio-neuroscience-consciousness-expert/` — neuroscience grounding notes
- `dennett-philosopher/` — philosophical coherence and anti-Cartesian review
- `deutsch-knowledge-theorist/` — epistemological critique and hard-to-vary analysis
