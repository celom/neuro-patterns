# Consensus Strategy — Ratified 2026-02-15, Updated 2026-02-18

Three-agent alignment session (Damasio, Dennett, Deutsch) ratified unanimously.

## Current State (Patterns 1-12 + Composition PoC)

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
| 10 | Repertoire of Counterfactuals | Decoupled modal reasoning: generate hypothetical scenarios, simulate without update, rank by contrastive value | Implemented |
| 11 | Intentional Stance Adapter | Attributed belief-desire-act interface: wrap any subsystem, project beliefs/desires from behavior, mechanical stance demotion | Implemented |
| 12 | Afferent Transducer | Sensory boundary: independent dimension checks, multiple drafts, neuroanatomical routing to pattern-native signals | Implemented |
| — | Composition PoC | Integration tests proving cross-pattern composition (26 seams) | Validated |

Together these cover the **selection triad** (generate, compete, broadcast), the **temporal dimension** (consolidate), **metacognitive monitoring** (observe), **cooperative error-correction** (cross-check), **neuromodulatory meta-control** (modulate), **narrative identity** (narrate), **modal reasoning** (counterfactual), **intentional interpretation** (mentalize), and **sensory transduction** (transduce).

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
14. **Predictive Loop → Counterfactuals**: decoupled simulation preserves model (predict without update)
15. **Counterfactuals → Memory**: high-contrastive outcomes become high-priority traces via outcomesAsTraces
16. **Narrative Self → Counterfactuals**: episode boundaries as branch points for narrative-branch generator
17. **Observer → Counterfactuals**: divergence magnitudes drive error-based scenario generation
18. **Dial → Counterfactuals**: DA modulates exploration breadth via gain function
19. **Intentional Stance → Observer**: stance accuracy as self-report for divergence detection
20. **Intentional Stance + Counterfactuals**: adapter interprets simulated (counterfactual) behavior
21. **Intentional Stance wraps Pandemonium**: BehaviorTap over competitive resolution
22. **Transducer → Dial → Predictive Loop**: arousal drives NE, NE modulates precision
23. **Transducer → GW**: salience-gated broadcast via appraisalAsBroadcast
24. **Transducer → Pandemonium**: appraisal modulates demon strengths via appraisalModulatedDemon
25. **Dial → Transducer**: top-down gain modulation (bidirectional) via attentionGainForDimension
26. **Transducer → Observer**: drafts as self-reports for divergence detection via draftsAsSelfReport

File: `packages/neuro-patterns/src/lib/composition.spec.ts` (28 tests), 268 total across 14 spec files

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

### ~~Pattern #10: Repertoire of Counterfactuals~~ — DONE

- **Lead framing**: Deutsch's constructor-theoretic counterfactual reasoning (modal reasoning is categorically distinct from prediction)
- **Dennett's condition**: Anti-Cartesian — generators are mechanical processes (error-driven, narrative-branch, stochastic), NOT intelligent agents choosing "interesting" counterfactuals
- **Damasio's condition**: Hippocampal dual role (fast encoder + simulation engine); predictiveLayerAsSimulator represents decoupled preplay; reality monitoring via immutable source tag on Scenario
- **Core interfaces**: `Intervention<T>` (Pearl's do-operator, NO actual field — state-independent), `Scenario<T>`, `DecoupledSimulator<T>`, `ScenarioGenerator<T>`, `ContrastiveEvaluator<T>`, `CounterfactualOutcome<T>`, `GenerationContext<T>`, `CounterfactualEngine<T>`
- **Factory functions**: `createCounterfactualEngine()`, `predictiveLayerAsSimulator()`, `errorDrivenGenerator()`, `narrativeBranchGenerator()`, `stochasticGenerator()`, `absoluteContrast()`, `outcomesAsTraces()`
- **Brain mapping**: Hippocampal preplay (Dragoi & Tonegawa 2011), DMN simulation (Schacter et al. 2007), PFC model-based planning (Daw et al. 2005), OFC counterfactual valuation (Wallis 2007), DA modulation (Wunderlich et al. 2012)
- **Anti-patterns**: The Omniscient Simulator, The Armchair Philosopher, The Crystal Ball, The Homunculus Questioner
- **Composition seams**: Predictive Loop → decoupled simulation, Memory → consolidated substrate, Counterfactuals → Memory via outcomesAsTraces, Narrative Self → branch points, Dial → breadth modulation, Observer → error-driven generation, Counterfactuals → GW (broadcast candidates)
- **Tests**: 25 tests covering interventions, scenarios, simulators, generators, evaluators, full pipeline, composition bridges, anti-Cartesian enforcement, pattern descriptor

### ~~Pattern #11: Intentional Stance Adapter~~ — DONE

- **Lead framing**: Dennett's intentional stance as predictive strategy (epistemology, not ontology)
- **Deutsch's conditions**: Structural criterion for stance applicability, beliefs/desires as functional characterizations, bidirectional counterfactualStance bridge, Observer composition for stance accuracy monitoring
- **Damasio's condition**: rTPJ belief inference (Saxe & Kanwisher 2003), mPFC desire inference (Amodio & Frith 2006), STS action understanding (Pelphrey et al. 2004), ACCg social prediction error (Apps et al. 2016), somatic attribution as optional composition bridge
- **Core interfaces**: `Belief<T>`, `Desire<T>`, `StanceLevel`, `StancePrediction<T>`, `BehaviorTap<T>` (read-only), `BeliefInferenceStrategy<T>`, `DesireInferenceStrategy<T>`, `Rationalizer<T>`, `IntentionalStanceAdapter<T>`
- **Factory functions**: `createIntentionalStanceAdapter()`, `latestOutputBelief()`, `trendBelief()`, `directionalDesire()`, `errorMinimizationDesire()`, `linearRationalizer()`, `stanceAsSelfReport()`
- **Brain mapping**: rTPJ (beliefs), mPFC (desires), dmPFC (rationality), aSTS (action prediction), anterior insula/dACC (stance demotion), TPJ+hippocampus (counterfactual mentalizing)
- **Anti-patterns**: Cartesian Gravity Well, Stance Absolutist, Mind Reader, Over-Mentalizer, Belief Reifier, Stance-Dependent Controller
- **Anti-Cartesian invariant**: BehaviorTap is read-only. Adapter has NO side effects on wrapped system. Remove adapter, behavior unchanged.
- **Stance demotion**: Mechanical — accuracy over sliding window drops below threshold → intentional → design → physical. Promotes back when accuracy improves.
- **Composition seams**: stanceAsSelfReport → Observer, adapter interprets simulated (counterfactual) behavior, BehaviorTap wraps Pandemonium/PredictiveLoop/NarrativeSelf
- **Tests**: 27 tests covering belief inference, desire inference, rationalizer, adapter core, stance demotion, anti-Cartesian enforcement, composition bridges, pattern descriptor

### ~~Pattern #12: Afferent Transducer~~ — DONE

- **Lead framing**: Damasio (somatic marker hypothesis; amygdala-insula-OFC appraisal circuit)
- **Dennett's condition**: Anti-Cartesian — independent dimension checks (no cross-access), multiple drafts (no Singleton Interpretation), renamed from "Appraisal" to "Afferent" to avoid homuncular connotations
- **Deutsch's condition**: Dimensions derived from neuroanatomical projection pathways (BLA→VTA=DA, CeA→LC=NE, BLA→NBM=ACh, OFC→DRN=5-HT), making them hard-to-vary. Novel contribution is constraint, not mechanism. Conceded (0→1) after Damasio's anatomical counter-argument.
- **Core interfaces**: `TransductionCheck<TRaw>`, `AppraisalProfile`, `SignalDraft`, `DraftStrategy`, `AppraisalExpectation<TRaw>`, `AppraisalError`, `InteractionRule`, `TransductionGainHook`, `AppraisalSignals`, `SignalRouter`, `AfferentTransducer<TRaw>`
- **Factory functions**: `createAfferentTransducer()`, `createDefaultSignalRouter()`, `dualRouteDraftStrategy()`, `goalRelevanceSuppressesArousal()`, `conflictBoostsArousal()`
- **Composition bridges**: `appraisalAsBroadcast()` (→GW), `appraisalModulatedDemon()` (→Pandemonium), `appraisalToEncodingPriority()` (→Memory), `draftsAsSelfReport()` (→Observer), `attentionGainForDimension()` (Dial↔Transducer bidirectional)
- **Brain mapping**: Scherer 2009 (CPM), LeDoux 1996 (dual route), Damasio 1994 (somatic markers), Pessoa & Adolphs 2010 (amygdala), Craig 2009 (anterior insula), Ochsner & Gross 2005 (reappraisal), Botvinick et al. 2001 (ACC conflict)
- **Anti-patterns**: The Appraiser (cross-dimensional access), The Singleton Interpretation (single draft), The Omniscient Sensor (downstream state access), The Comprehending Transducer (monolithic function)
- **Tests**: 25 tests covering creation, check isolation, profiles, drafts, interaction rules, prediction errors, routing, gain hooks, composition bridges, anti-patterns, stability, pattern descriptor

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
- [x] Implemented Pattern #10: Repertoire of Counterfactuals (Deutsch lead, 2026-02-16)
- [x] Implemented Pattern #11: Intentional Stance Adapter (Dennett lead, 2026-02-16)
- [x] Updated composition tests with Counterfactual and Intentional Stance seams (21 total)
- [x] Implemented Pattern #12: Afferent Transducer (Damasio lead, 2026-02-18)
- [x] Updated composition tests with Afferent Transducer seams (26 total)

## Agent Clarifications on Record

- **Dennett on Principle #3**: The Heterophenomenological Observer is NOT a homunculus — it is competence without comprehension at the meta-level (data collection + divergence detection, no "understanding")
- **Deutsch on Principle #5**: Neuroanatomical grounding is consistent with anti-reductionism — it requires mapping, not reduction. Higher-level patterns remain autonomous at their own explanatory level
- **Deutsch on future prioritization**: Repertoire-of-Counterfactuals fills the most fundamental epistemological gap (modal reasoning) and should be prioritized over Narrative Self and Dial when the substrate is ready
- **2026-02-16 decision (2-1)**: Dial + Narrative Self implemented before Counterfactuals. Deutsch noted objection; substrate for Counterfactuals (Memory + Dial + Narrative Self) is now complete. Counterfactuals becomes Pattern #10
- **2026-02-16 consensus (3-0)**: Pattern #10 (Counterfactuals) implemented first, then Pattern #11 (Intentional Stance). Dependency is one-directional: #11's counterfactualStance bridge requires #10. Deutsch's key condition: Intervention<T> has NO actual field (state-independent do-operator). Dennett's key condition: BehaviorTap is read-only, adapter is epistemology not ontology. Damasio's key condition: hippocampal dual role (encoder + simulator), reality monitoring via source tag.
