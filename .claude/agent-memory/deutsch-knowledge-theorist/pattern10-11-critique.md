# Pattern #10 and #11 Implementation Critique -- Deutsch

Date: 2026-02-16

## Pattern #10: Counterfactual Engine

### Spec Status
No spec file exists (confirmed via glob search). Must be written from scratch.

### Load-Bearing Tests Required (25 total)
1. Intervention.apply transforms state (NOT identity)
2. Intervention.variable identifies what was altered
3. Scenario pairs actual + hypothetical (both required)
4. Scenario.source tags origin
5. DecoupledSimulator produces output via predict()
6. DecoupledSimulator does NOT call update() -- THE critical architectural test
7. predictiveLayerAsSimulator bridge works
8. errorDrivenGenerator produces interventions from errors
9. narrativeBranchGenerator produces from episode boundaries
10. stochasticGenerator respects count parameter
11. Generators are deterministic given same context
12. maxScenarios caps generator output
13. absoluteContrast preserves magnitude ordering
14. Zero contrast for identity transformation
15. Evaluator handles configured symmetry/asymmetry
16. CounterfactualEngine.evaluate returns sorted outcomes
17. Engine is stateless across calls
18. Empty context produces stochastic-only scenarios
19. Full pipeline integration
20. outcomesAsTraces maps contrastive value to priority
21. generationContextFromErrors bridge
22. generationContextFromDivergences bridge
23. generationContextFromNarrative bridge (episode boundaries)
24. Pattern descriptor structure
25. Known uses populated

### Critical Design Decision: No `actual` field on Intervention
Intervention is a TRANSFORMATION, not a transformation-of-a-specific-thing.
The `apply(actual: T): T` method takes actual as argument.
Storing `actual` would couple intervention to specific state (wrong: makes it non-reusable).
Pearl's do-operator is defined independently of current state.

### Impossibility Result Test
Systematically wrong model produces wrong counterfactuals.
Only grounding against actual outcomes corrects them.
This distinguishes from CRYSTAL BALL anti-pattern.

## Pattern #11: Intentional Stance Adapter

### Five Conditions from Deutsch

1. **StanceApplicabilityTest**: structural criterion for when intentional stance is appropriate
   - Appropriate when: target shows hard-to-vary patterns AND belief-desire compresses description
   - Without this: OVER-MENTALIZER anti-pattern

2. **Evidential provenance on beliefs/desires**: `attributedBy` + `evidenceBasis` fields
   - `inferredAt` is necessary but not sufficient
   - Belief without evidence basis = BELIEF REIFIER anti-pattern

3. **Comparative stance scoring**: predictions scored ACROSS stance levels
   - When intentional stance scores worse than design stance, auto-demote
   - This is the Popperian structure: stances are conjectures, refuted by predictive failure

4. **Bidirectional counterfactualStance()**:
   - Forward: hypothetical behavior -> hypothetical beliefs/desires
   - Backward: hypothetical beliefs/desires -> predicted behavior (THE explanatory direction)

5. **Somatic attribution from BehaviorTap only**: no direct internal state access
   - Must be INFERRED, not read
   - Otherwise violates read-only constraint -> MIND READER anti-pattern

### Non-Load-Bearing Components (mark as implementation hints)
- MentalizingStrategy ('simulation' | 'schema') -- neuroanatomical detail, not structural
- Specific inference strategy implementations -- load-bearing interface is BeliefInferenceStrategy, not any particular factory

## Composition Between #10 and #11

### counterfactualStance() bridge (bidirectional)
- Engine -> Adapter: CounterfactualOutcome -> interpret(hypotheticalBehavior) -> attributed beliefs/desires
- Adapter -> Engine: attributed beliefs/desires -> GenerationContext -> belief-revision counterfactuals

### Joint Observer composition
- Engine + Observer: simulation accuracy monitoring
- Adapter + Observer: stance accuracy monitoring
- JOINT: consistency between counterfactual stance predictions and actual stance predictions

### Missing seam (flagged, not required for launch)
- Adapter wrapping Repertoire: beliefs attributed to ensemble, not individual members

## Implementation Order: #10 FIRST
1. Dependency: #11 requires #10, not vice versa
2. Test infrastructure: #10's bridges use existing PredictiveLayer
3. Epistemological priority: counterfactuals more fundamental than stance attribution
