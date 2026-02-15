# Neuro Patterns -- Agent Memory

## Project Context
- Library: "Neuro Patterns: Elements of Reusable Cognitive Architecture"
- GoF-style design pattern catalog derived from brain mechanisms, applied to neural model architectures and software
- TypeScript Nx monorepo with bun, Vite, Vitest
- Core package: `packages/neuro-patterns/`

## Pattern Catalog (v1 brainstorm, 10 patterns)
See `patterns-catalog.md` for full details. Summary:
1. **Thalamic Gate** -- context-sensitive relay/routing (TRN, thalamocortical gating -> MoE router, middleware pipeline)
2. **Predictive Loop** -- prediction-error minimization (cortical hierarchies -> delta sync, residual connections)
3. **Hippocampal Replay** -- offline consolidation (SWR replay -> experience replay, WAL + compaction)
4. **Lateral Inhibition** -- winner-take-all competition (GABAergic interneurons -> softmax, leader election)
5. **Global Workspace Broadcast** -- conscious access via competitive broadcast (GNW -> pub/sub event bus with exclusive write)
6. **Neuromodulatory Dial** -- meta-control via diffuse signaling (DA/NE/ACh/5HT -> dynamic hyperparameters, feature flags)
7. **Cerebellar Forward Model** -- efference copy & internal simulation (cerebellum -> shadow/dry-run systems, speculative execution)
8. **Cortical Column** -- canonical microcircuit reuse (6-layer columns -> homogeneous microservice with canonical interface)
9. **Default Mode Toggle** -- anti-correlated network switching (DMN vs DAN -> dual-mode scheduler with salience interrupt)
10. **Hebbian Ensemble** -- activity-dependent wiring (LTP/STDP -> adaptive co-allocation, affinity clustering)

## User Profile
- Building this library from scratch; interested in rigorous neuroscience-to-software mappings
- Wants non-obvious, well-established mechanisms (not just "neural network = network")
- Appreciates specificity: brain regions, circuits, dynamics, citations
