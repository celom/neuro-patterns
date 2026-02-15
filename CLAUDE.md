# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Neuro Patterns is a TypeScript library cataloging design patterns for neural model architectures, in the style of the Gang of Four. It documents recurring solutions (attention mechanisms, residual connections, MoE gating, adapters, etc.) as formal, composable patterns.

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
bunx vitest run packages/neuro-patterns/src/lib/neuro-patterns.spec.ts
```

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
