# Neuro Patterns: Elements of Reusable Cognitive Architecture

Design patterns for neural models -- a structured catalog in the tradition of *Design Patterns: Elements of Reusable Object-Oriented Software* (Gang of Four), applied to the architectures, training regimes, and inference strategies that recur across modern neural systems.

## Motivation

The GoF patterns gave software engineers a shared vocabulary for recurring object-oriented designs. Neural architectures have developed their own recurring solutions -- attention mechanisms, residual connections, mixture-of-experts gating, adapter layers, chain-of-thought scaffolding -- but they lack the same kind of rigorous, cataloged treatment. **Neuro Patterns** aims to fill that gap by documenting these solutions as first-class design patterns with clear intent, structure, trade-offs, and composability.

## Pattern Format

Each pattern follows a consistent template:

- **Name** -- a concise, memorable identifier
- **Intent** -- the problem the pattern solves
- **Motivation** -- a concrete scenario illustrating the need
- **Structure** -- architectural diagram and key components
- **Participants** -- the roles each component plays
- **Collaborations** -- how participants interact
- **Consequences** -- trade-offs, benefits, and liabilities
- **Implementation** -- practical guidance and code
- **Known Uses** -- real-world models and papers that employ the pattern
- **Related Patterns** -- connections to other patterns in the catalog

## Project Structure

```
neuro-patterns/
  packages/
    neuro-patterns/       # core library
  nx.json                 # Nx workspace config
  package.json            # root workspace
```

This is an [Nx](https://nx.dev) monorepo using TypeScript, Vite, and Vitest.

## Getting Started

```sh
# install dependencies
bun install

# build
bunx nx build neuro-patterns

# test
bunx nx test neuro-patterns
```

## License

MIT
