# Consensus Strategy — Ratified 2026-02-15, Updated 2026-02-16

Three-agent alignment session (Damasio, Dennett, Deutsch) ratified unanimously.

## Current State (Patterns 1-9 + Composition PoC)

| # | Pattern | Role | Status |
|---|---------|------|--------|
| 1 | Neural Pattern (base type) | Type system: participants, collaborations, consequences, known uses | Implemented |
| 2 | Predictive Loop | Vertical error-correction: top-down predictions, bottom-up errors | Implemented |
| 3 | Pandemonium Engine | Horizontal competition: demons bid, inhibition resolves | Implemented |
| 4 | Global Workspace Broadcast | Information integration: salience competition, broadcast to all | Implemented |
| 5 | Memory Consolidation Loop | Temporal persistence: fast buffer, selective replay, slow consolidation | Implemented |
| 6 | Heterophenomenological Observer | Meta-level monitoring: self-reports vs observations, divergence detection, modulation feedback | Implemented |
| 7 | Adaptive Repertoire | Cooperative population coding: differently-wrong members cross-check to cancel errors, Hebbian diversity, homeostatic regulation | Implemented |
| 8 | Neuromodulatory Dial | Four-channel gain modulation (DA/NE/ACh/5-HT): cross-cutting meta-control of all existing patterns | Implemented |
| 9 | Narrative Self Aggregator | Event-sourced identity construction: episode segmentation, editorial strategies, Multiple Drafts model | Implemented |
| — | Composition PoC | Integration tests proving cross-pattern composition | Validated |

Together these cover the **selection triad** (generate, compete, broadcast), the **temporal dimension** (consolidate), **metacognitive monitoring** (observe), **cooperative error-correction** (cross-check), **neuromodulatory meta-control** (modulate), and **narrative identity** (narrate).

### Composition PoC (validated 2026-02-16)

Proved composition seams across all patterns:
1. **Pandemonium → GW → Buffer**: competitive selection flows through broadcast into memory encoding
2. **Buffer → Consolidation → Predictive Loop**: replayed traces train the predictive hierarchy (error decreases)
3. **Full 4-pattern pipeline**: competition → broadcast → consolidation → learning produces emergent convergence
4. **Temporal decoupling**: signals from different time phases are mixed during consolidation; predictor reflects both clusters rather than just the most recent
5. **Observer → Pandemonium/Predictive Loop**: divergence detection for overconfident bids and overfitting
6. **Repertoire → Pandemonium → GW**: nursery-to-arena pipeline (trained members graduate to competitive demons)
7. **Observer → Repertoire**: diversity collapse detection via disagreement drop
8. **Observer → Dial → Predictive Loop**: divergence → NE drive → precision modulation (full feedback loop)
9. **Dial → multiple patterns simultaneously**: DA/NE/ACh/5-HT gains applied to temperature, precision, learning rate, temporal window
10. **Memory Consolidation → Narrative Self**: buffer traces as narrative trace source
11. **Narrative Self → Observer**: coherence as self-report for confabulation detection
12. **Narrative Self → Consolidation**: narrative reconstruction triggered by consolidation cycle
13. **Dial → Narrative Self**: DA modulates episode salience via gain function

File: `packages/neuro-patterns/src/lib/composition.spec.ts` (15 tests, ~143 total across 9 spec files)

## Implemented Patterns (Details)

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

### ~~Pattern #7: Adaptive Repertoire~~ — DONE

- **Lead framing**: Deutsch's Error-Correcting Repertoire (robustness through structured diversity — differently-wrong representations cross-check to cancel errors)
- **Damasio's mechanism**: Hebbian self-organization (BCM rule) as primary `DiversityStrategy` + three homeostatic constraints (synaptic scaling, competitive normalization, inactive pruning)
- **Dennett's bridge**: Named "Adaptive Repertoire"; anti-Cartesian review: aggregator must be a pure function (no Committee Chair); anti-patterns "Potemkin Ensemble" and "Committee Chair" documented in liabilities
- **Architecture**: Dual to Pandemonium — competition (one/few survive) vs cooperation (all contribute, errors cancel)
- **Core interfaces**: `Contribution<O>`, `RepertoireMember<I,O>`, `CrossCheckResult<O>`, `CrossCheckAggregator<O>`, `DiversityStrategy<I,O>`, `HomeostaticRegulator<O>`, `Repertoire<I,O>`
- **Factory functions**: `createRepertoire()`, `hebbianDiversity()`, `createHomeostaticRegulator()`, `weightedAverageCrossCheck()`, `majorityCrossCheck()`, `memberAsDemon()`
- **Brain mapping**: Population coding V1 (Pouget et al. 2000), cell assemblies (Buzsaki 2010), motor population coding (Georgopoulos et al. 1986), BCM rule (Bienenstock, Cooper & Munro 1982), divisive normalization (Carandini & Heeger 2012)
- **Software mapping**: Random forests (Breiman 2001), error-correcting codes (Shannon/Hamming), Byzantine fault tolerance (Lamport et al. 1982), Condorcet's jury theorem / wisdom of crowds (Surowiecki 2004)
- **Composition**: `memberAsDemon()` bridge for nursery-to-arena pipeline; Repertoire feeds trained members into Pandemonium for macro-competition
- **Tests**: 23 tests covering aggregation, Hebbian learning, homeostatic regulation, error cancellation, nursery composition, pattern descriptor

### ~~Pattern #8: Neuromodulatory Dial~~ — DONE

- **Lead framing**: Damasio's ascending modulatory systems as gain control
- **Dennett's condition**: Anti-Cartesian — controller is a mechanical gain loop, NOT a homunculus with interpretive power
- **Deutsch's condition**: Hard-to-vary — tonic/phasic duality, cross-channel interactions, homeostatic drift are all load-bearing
- **Core interfaces**: `ModulatorState`, `ModulatorDrive`, `GainFunction`, `CrossChannelRule`, `DialController`
- **Factory functions**: `createDialController()`, `createDefaultDialConfig()`, `daNEReciprocal()`, `ne5HTAntagonism()`, `da5HTOpponency()`
- **Gain bridges**: `dopamineToPandemoniumTemperature()`, `norepinephrineToPrecisionGain()`, `acetylcholineToLearningRate()`, `serotoninToTemporalWindow()`
- **Brain mapping**: VTA/SNc DA (Schultz et al. 1997), LC NE (Aston-Jones & Cohen 2005), NBM ACh (Hasselmo 2006; Yu & Dayan 2005), DRN 5-HT (Miyazaki et al. 2014; Daw et al. 2002)
- **Cross-channel rules**: DA-NE reciprocal (Sara 2009), NE-5HT antagonism (Haddjeri et al. 1997), DA-5HT opponency (Daw et al. 2002)
- **Composition**: Observer divergence → NE drives; gains modulate all existing patterns; cross-cutting without content
- **Anti-patterns**: Homunculus Knob, Modulator Cascade, Gain Collapse, Temporal Aliasing, Parameter Explosion
- **Tests**: 25 tests covering state management, drives, decay, homeostasis, cross-channel interactions, gain functions, composition bridges

### ~~Pattern #9: Narrative Self Aggregator~~ — DONE

- **Lead framing**: Dennett's Multiple Drafts model — center of narrative gravity
- **Damasio's condition**: Episode segmentation grounded in hippocampal event boundaries (Baldassano et al. 2017), salience from amygdala-hippocampal tagging (LaBar & Cabeza 2006)
- **Deutsch's condition**: Substrate-independent — editorial strategy operates on structural properties (timing, salience, tags) not content of T; hard-to-vary — segmentation, editorial, coherence are all load-bearing
- **Core interfaces**: `Episode<T>`, `SegmentationStrategy<T>`, `EditorialStrategy<T>`, `NarrativeState<T>`, `CoherenceMetric<T>`, `NarrativeSelf<T>`
- **Factory functions**: `createNarrativeSelf()`, `temporalSegmentation()`, `salienceSegmentation()`, `recencyEditorial()`, `coherenceEditorial()`, `tagCoherence()`
- **Composition bridges**: `narrativeAsSelfReport()` (→ Observer), `narrativeAsConsolidationTarget()` (→ Memory Consolidation)
- **Brain mapping**: Hippocampal event segmentation (Zacks et al. 2007), DMN narrative construction (Raichle et al. 2001; Hassabis & Maguire 2007), mPFC self-referential processing (Northoff et al. 2006), schema-consistent reconstruction (Bartlett 1932)
- **Anti-patterns**: The Autobiographer, The Unchanging Core, The Single Draft, Narrative Confabulation, Reconstruction Storm
- **Tests**: 25 tests covering segmentation strategies, editorial strategies, coherence metrics, Multiple Drafts, composition bridges, anti-Cartesian constraint

## Future Patterns (Ordered by Dependency)

| Pattern | Agent | Dependency | Notes |
|---------|-------|------------|-------|
| Repertoire of Counterfactuals | Deutsch | Full substrate now ready: Memory + Dial + Narrative Self | Categorically new mode of cognition — modal reasoning. Deutsch flags: highest priority now that substrate is complete |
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
- [x] Implemented Pattern #8: Neuromodulatory Dial (Damasio lead, 2026-02-16)
- [x] Implemented Pattern #9: Narrative Self Aggregator (Dennett lead, 2026-02-16)
- [x] Updated composition tests with Dial and Narrative Self seams

## Agent Clarifications on Record

- **Dennett on Principle #3**: The Heterophenomenological Observer is NOT a homunculus — it is competence without comprehension at the meta-level (data collection + divergence detection, no "understanding")
- **Deutsch on Principle #5**: Neuroanatomical grounding is consistent with anti-reductionism — it requires mapping, not reduction. Higher-level patterns remain autonomous at their own explanatory level
- **Deutsch on future prioritization**: Repertoire-of-Counterfactuals fills the most fundamental epistemological gap (modal reasoning) and should be prioritized over Narrative Self and Dial when the substrate is ready
- **2026-02-16 decision (2-1)**: Dial + Narrative Self implemented before Counterfactuals. Deutsch noted objection; substrate for Counterfactuals (Memory + Dial + Narrative Self) is now complete. Counterfactuals becomes Pattern #10
