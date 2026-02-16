# Consensus Strategy — Ratified 2026-02-15

Three-agent alignment session (Damasio, Dennett, Deutsch) ratified unanimously.

## Current State (Patterns 1-5 + Composition PoC)

| # | Pattern | Role | Status |
|---|---------|------|--------|
| 1 | Neural Pattern (base type) | Type system: participants, collaborations, consequences, known uses | Implemented |
| 2 | Predictive Loop | Vertical error-correction: top-down predictions, bottom-up errors | Implemented |
| 3 | Pandemonium Engine | Horizontal competition: demons bid, inhibition resolves | Implemented |
| 4 | Global Workspace Broadcast | Information integration: salience competition, broadcast to all | Implemented |
| 5 | Memory Consolidation Loop | Temporal persistence: fast buffer, selective replay, slow consolidation | Implemented |
| 6 | Heterophenomenological Observer | Meta-level monitoring: self-reports vs observations, divergence detection, modulation feedback | Implemented |
| — | Composition PoC | Integration tests proving all 4 runtime patterns compose | Validated |

Together these cover the **selection triad** (generate, compete, broadcast), the **temporal dimension** (consolidate), and **metacognitive monitoring** (observe).

### Composition PoC (validated 2026-02-15)

Proved all three composition seams documented in Pattern #5:
1. **Pandemonium → GW → Buffer**: competitive selection flows through broadcast into memory encoding
2. **Buffer → Consolidation → Predictive Loop**: replayed traces train the predictive hierarchy (error decreases)
3. **Full 4-pattern pipeline**: competition → broadcast → consolidation → learning produces emergent convergence
4. **Temporal decoupling**: signals from different time phases are mixed during consolidation; predictor reflects both clusters rather than just the most recent

File: `packages/neuro-patterns/src/lib/composition.spec.ts` (4 tests, 46 total across 5 spec files)

## Next Patterns (Ratified Roadmap)

### ~~Pattern #5: Memory Consolidation Loop~~ — DONE

Implemented and composition-validated. See Current State above.

### ~~Pattern #6: Heterophenomenological Observer~~ — DONE

- **Lead framing**: Dennett's skeptical telemetry
- **Damasio's condition**: Includes modulation feedback interface — observation results feed back to adjust system parameters (bridges toward Neuromodulatory Dial)
- **Deutsch's condition**: Counterfactual structure explicit — Observer models "what would processing look like from outside?", which is itself counterfactual reasoning
- **Core interfaces**: `SelfReport<T>`, `Observation<T>`, `Divergence<T>`, `Observer<T>` with collectReport/collectObservation/detectDivergences
- **Brain mapping**: Anterior insula + dorsal ACC (salience network), metacognition circuits
- **Software mapping**: LIME/SHAP interpretability, hallucination detection, runtime monitoring
- **Anti-Cartesian note**: NOT a homunculus. A data collection and divergence detection mechanism — competence without comprehension at the meta-level
- **Composition**: Monitors all patterns. Detects when Pandemonium bids diverge from competence, GW broadcasts diverge from usefulness, Predictive Loop errors diverge from signal

### >>> Pattern #7: Adaptive Repertoire — NEXT <<<

- **Framing**: Deutsch's Error-Correcting Repertoire (robustness through structured diversity — differently-wrong representations cross-check to cancel errors)
- **Mechanism**: Damasio's Hebbian self-organization as primary `DiversityStrategy` (population discovers structure through co-activation)
- **Name**: "Adaptive Repertoire" (Dennett's bridge term)
- **Architecture**: Dual to Pandemonium — competition (one/few survive) vs cooperation (all contribute, errors cancel)
- **Core interfaces**: `RepertoireMember<T>`, `DiversityStrategy` (Hebbian, homeostatic, imposed), `CrossCheckAggregator`, `Repertoire<T>`
- **Homeostatic constraints**: Synaptic scaling, competitive normalization, inactive-connection decay to prevent collapse
- **Brain mapping**: Population coding (V1, Pouget et al.), CLS, cell assemblies (Buzsaki 2010)
- **Software mapping**: Ensemble methods (random forests, boosting), Byzantine fault tolerance, error-correcting codes
- **Composition**: Pandemonium = macro competition, Repertoire = micro cooperation. Repertoire is the "nursery" that produces and maintains Pandemonium demons

## Future Patterns (Ordered by Dependency)

| Pattern | Agent | Dependency | Notes |
|---------|-------|------------|-------|
| Narrative Self Aggregator | Dennett | Consumes Memory Consolidation Loop output | Event-sourced identity, editorial revision of memory |
| Neuromodulatory Dial | Damasio | Partially bridged by Observer's modulation feedback | Meta-control: DA/NE/ACh/5-HT as gain modulators |
| Repertoire of Counterfactuals | Deutsch | Needs memory + self-model as substrate | Categorically new mode of cognition — modal reasoning. Deutsch flags: prioritize over Narrative Self and Dial when reached |
| Intentional Stance Adapter | Dennett | Benefits from all above | Uniform belief-desire-act interface wrapping any subsystem |

## Architectural Principles (Shared Constraints)

1. **Substrate independence** (Deutsch): All memory/knowledge patterns specify transformations, not encodings
2. **Composability** (all three): Every new pattern specifies how it composes with existing ones
3. **Anti-Cartesian** (Dennett): No pattern introduces a centralized observer or homunculus
4. **Hard-to-vary** (Deutsch): Every component in every pattern is load-bearing — remove it and the pattern breaks
5. **Neuroanatomical grounding** (Damasio): Every pattern maps to identifiable brain circuits with specific citations

## Immediate Actions Completed

- [x] Updated Global Workspace `consequences.liabilities` with access-vs-awareness clarification
- [x] Revised Baars known-use description to distinguish routing mechanism from consciousness claim
- [x] Added `Heterophenomenological Observer` to `relatedPatterns`

## Agent Clarifications on Record

- **Dennett on Principle #3**: The Heterophenomenological Observer is NOT a homunculus — it is competence without comprehension at the meta-level (data collection + divergence detection, no "understanding")
- **Deutsch on Principle #5**: Neuroanatomical grounding is consistent with anti-reductionism — it requires mapping, not reduction. Higher-level patterns remain autonomous at their own explanatory level
- **Deutsch on future prioritization**: Repertoire-of-Counterfactuals fills the most fundamental epistemological gap (modal reasoning) and should be prioritized over Narrative Self and Dial when the substrate is ready
