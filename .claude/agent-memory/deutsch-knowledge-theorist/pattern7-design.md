# Pattern #7: Adaptive Repertoire -- Deutsch Design Document

Date: 2026-02-16

## Core Principle
Differently-wrong representations cross-check to cancel errors.
STRUCTURED diversity (not random redundancy) is load-bearing.

## Interfaces Designed

### RepertoireMember<I, O>
- respond(input: I): O
- errorLikelihood(input: I): number  -- LOAD-BEARING: distinguishes from Pandemonium demon
- Constructor: limited constructor, I->O reliable in some input regions, unreliable in others
- errorLikelihood is a counterfactual claim

### CrossCheckResult<O>
- output: O
- disagreement: number [0,1] -- LOAD-BEARING: error-detection signal
- contributors: number -- LOAD-BEARING: reliability of low-disagreement depends on N

### CrossCheckAggregator<I, O>
- aggregate(input, responses[]) -> CrossCheckResult
- THE core of the pattern: transforms {unreliable set} -> {reliable result}
- Constructor task: {unreliable I->O transformations} -> {reliable I->O transformation}

### DiversityStrategy<I, O>
- adjust(members, lastResult, input) -> DiversityAdjustment
- Returns instructions (follows InhibitionStrategy/ReplayStrategy convention)
- MANDATORY participant (impossibility argument)

### DiversityAdjustment<I, O>
- retain, spawn, remove, diversityIndex
- diversityIndex is homeostatic feedback signal

### Repertoire<I, O>
- crossCheck(input) -> CrossCheckResult  (dual to Pandemonium.compete)
- members, diversityIndex (observable state for composition)

## Strategy Implementations
1. weightedMeanAggregator() -- numeric, weights by (1-errorLikelihood)
2. hebbianDiversity(correlationThreshold, minMembers) -- Damasio's self-organization
3. homeostaticDiversity(scalingRate, inactivityThreshold, minMembers) -- anti-collapse

## Impossibility Result (SCOPED)
Local adaptation without diversity constraints -> collapse to redundancy (finite time)
Scoping: applies to systems with single global attractor + local optimization
Biological evidence: Turrigiano & Nelson 2004 (synaptic scaling)

## Composition Seams
1. Pandemonium (DUAL): memberAsDemon adapter, strength = 1 - errorLikelihood
2. Global Workspace: resultAsBroadcast, salience = disagreement
3. Predictive Loop: repertoireLayer wraps repertoire as PredictiveLayer
4. Memory Consolidation: repertoireAsTarget, crossCheck cycles diversify population
5. Observer: monitors diversityIndex (self-report) vs disagreement-on-probes (observation)

## Six Criteria Assessment
1. Hard-to-vary: PASSES -- every component load-bearing (9/9 audit)
2. Explanatory reach: PASSES -- population coding, ensembles, BFT, ECC, Condorcet
3. Knowledge-creation: PARTIAL -- provides reliable substrate, not explanations
4. Falsifiability: PASSES -- 3 testable predictions
5. Constructor-theoretic: PASSES -- counterfactual structure throughout
6. Anti-reductionist: PASSES -- operates at representational/epistemological level

## Key Design Decisions
- errorLikelihood (not confidence): characterizes error CONDITIONS, not mere uncertainty
- crossCheck (not aggregate): deliberate contrast with Pandemonium's compete
- Dual I/O types: members can map between types
- DiversityStrategy mandatory: impossibility result makes it load-bearing
- Composition adapters in tests, not core module
