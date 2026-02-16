# Pattern #10: Repertoire of Counterfactuals -- Deutsch Design Document

Date: 2026-02-16

## Core Principle
Counterfactual reasoning is a categorically distinct cognitive mode from prediction.
Prediction: {actual context} --> {next state}
Counterfactual: {actual state + hypothetical intervention} --> {predicted consequence}

The distinction is load-bearing: it requires DECOUPLED simulation (not coupled to sensory-motor loop).

## Constructor-Theoretic Foundation
Constructor theory is ABOUT counterfactuals: which transformations are possible/impossible.
A system that reasons counterfactually can represent constructor-theoretic claims about reality.
This is why I flagged this as the highest priority pattern since Session 1.

## Interfaces Designed

### Intervention<T>
- variable: string (what is altered)
- apply(actual: T): T (the do-operator)
- LOAD-BEARING: without intervention, counterfactual = prediction

### Scenario<T>
- actual: T, interventions: Intervention<T>[], hypothetical: T, source: string
- LOAD-BEARING: actual + hypothetical together enable contrastive evaluation

### DecoupledSimulator<T>
- simulate(hypothetical: T): T
- Calls predict() but NOT update() -- this IS the decoupling
- Bridge to Predictive Loop: reuses same generative model

### ScenarioGenerator<T>
- generate(actual, context) -> Scenario[]
- ANTI-CARTESIAN: mechanical process, not homunculus choosing "interesting" counterfactuals
- Three implementations: errorDriven, narrativeBranch, stochastic
- Convention matches ReplayStrategy/InhibitionStrategy (pluggable, structural)

### ContrastiveEvaluator<T>
- contrast(simulated, actual): number
- Analogous to DivergenceStrategy but modal (hypothetical vs actual) not epistemic (report vs observation)

### CounterfactualOutcome<T>
- scenario, simulatedOutcome, actualOutcome, contrastiveValue
- contrastiveValue is LOAD-BEARING: without ranking, all counterfactuals equally (ir)relevant

### GenerationContext<T>
- recentErrors, recentDivergences, narrativeTrajectory, explorationBreadth
- Structured bridge to composed patterns without generators knowing about them

### CounterfactualEngine<T>
- evaluate(actual, context) -> CounterfactualOutcome[] (sorted by contrastive value desc)
- Stateless per cycle (like Observer and NarrativeSelf)

## Factory Functions
- createCounterfactualEngine(config)
- errorDrivenGenerator(makeIntervention, topK?)
- narrativeBranchGenerator(branchAt)
- stochasticGenerator(perturb, count?)
- absoluteContrast()
- predictiveLayerAsSimulator(layer) -- THE key bridge

## Composition Seams (7 total)
1. Predictive Loop -> Counterfactuals: predictiveLayerAsSimulator (decoupled mode)
2. Memory Consolidation -> Counterfactuals: consolidated knowledge as simulation substrate
3. Counterfactuals -> Memory: outcomesAsTraces (high-contrastive outcomes as high-priority traces)
4. Narrative Self -> Counterfactuals: episode boundaries as branch points for generation
5. Dial -> Counterfactuals: DA modulates exploration breadth
6. Observer -> Counterfactuals: divergences drive error-based scenario generation
7. Counterfactuals -> GW: high-contrastive outcomes as broadcast candidates

## Anti-Patterns
1. THE OMNISCIENT SIMULATOR -- perfect simulation eliminates epistemic value
2. THE ARMCHAIR PHILOSOPHER -- endless simulation without acting
3. THE CRYSTAL BALL -- confusing simulation with reliable foresight
4. THE HOMUNCULUS QUESTIONER -- intelligent agent choosing which counterfactuals to consider

## Hard-to-Vary Audit
8/8 components load-bearing (Intervention, Scenario, DecoupledSimulator, ContrastiveEvaluator, ScenarioGenerator, GenerationContext, contrastiveValue, maxScenarios)

## Six Criteria: PASSES (5/6 full, 1 partial)
1. Hard-to-vary: PASSES
2. Reach: PASSES (model-based RL, scenario planning, formal verification, Pearl's causal inference, MCTS, XAI counterfactual explanations)
3. Knowledge-creation: PARTIAL (creates contrastive data, not explanations; composition with Memory Consolidation closes gap)
4. Falsifiability: PASSES (3 testable predictions)
5. Constructor-theoretic: PASSES (the pattern IS about counterfactuals)
6. Anti-reductionist: PASSES

## Brain Circuit Mappings
- Hippocampal preplay (Dragoi & Tonegawa 2011)
- DMN episodic future simulation (Schacter, Addis & Buckner 2007)
- PFC model-based planning (Daw, Niv & Dayan 2005)
- OFC outcome evaluation (Wallis 2007)
- DA modulation of model-based vs model-free (Wunderlich et al. 2012)

## Key Neuroanatomical Insight
Hippocampus dual role: fast encoder (Memory Consolidation) AND simulation engine (Counterfactuals).
Same spatial maps serve both purposes. Hippocampal damage impairs both episodic memory AND prospective simulation (Hassabis et al. 2007).

## Test Plan: 25 tests
Core engine (6), Intervention/Scenario (4), Generators (6), Evaluator (2), Composition (5), Descriptor (2)

## Impossibility Result
Cannot assess counterfactual accuracy without eventually testing predictions against reality.
Pure simulation cannot self-validate. Empirical grounding is necessary.

## Pattern #11 (Intentional Stance Adapter) -- My Conditions
- Must specify structural criterion for when intentional stance is appropriate (not just "everything")
- Belief/desire must be functional characterizations, not irreducible primitives
- Must compose with Observer for stance accuracy monitoring
- Must compose with Counterfactual Engine for belief-desire reasoning
- Must fail gracefully when intentional stance predictions are worse than design/physical stance
