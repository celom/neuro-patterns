# Intentional Stance Adapter Design Analysis (Pattern #11)

## Status: Design proposal, updated after philosophical coherence review (2026-02-16)

## Core Philosophical Constraint
The intentional stance is a PREDICTIVE STRATEGY, not an ontological claim.
Beliefs and desires are PROJECTED onto systems by interpreters, not discovered within them.
The adapter is epistemology, not ontology.

## Key Interfaces
- `Belief<T>`, `Desire<T>`, `Intention<T>` - attributed mental states (all carry inferredAt)
- `StanceLevel` = 'physical' | 'design' | 'intentional' - stance hierarchy
- `StancePrediction<T>` - prediction with stance level that generated it, PLUS confidence measure
- `BeliefInferenceStrategy<T>`, `DesireInferenceStrategy<T>` - project beliefs/desires from behavior
- `Rationalizer<T>` - combine beliefs + desires into predictions (rationality assumption)
- `BehaviorTap<T>` - read-only observation of wrapped system (anti-Cartesian enforcement)
- `IntentionalStanceAdapter<T>` - the full adapter with interpret/scorePrediction/demotion
- `IntentionalStanceConfig<T>` - configuration object

## Anti-Cartesian Invariant
The adapter has NO side effects on the wrapped system.
BehaviorTap is read-only. Remove the adapter, behavior is unchanged.
This is enforced at the type level:

```typescript
interface BehaviorTap<T> {
  readonly observe: () => T;  // no mutative methods exposed
}
```

Note: T itself could contain mutable references. The spec must include a test
verifying the adapter cannot mutate the system through the tap.

## Six Anti-Patterns
1. **Cartesian Gravity Well** - treating attributed beliefs as ontologically real
2. **Stance Absolutist** - refusing to demote when intentional stance fails
3. **Mind Reader** - reading internal state instead of inferring from behavior.
   Collapses map/territory distinction: adapter's beliefs about the system (map)
   vs system's actual internal state (territory). Direct access makes predictions
   trivially accurate but epistemically vacuous.
4. **Over-Mentalizer** - wrapping simple systems that don't benefit
5. **Belief Reifier** - persisting beliefs beyond their behavioral evidence
6. **Stance-Dependent Controller** (NEW) - system behavior changes when adapter is
   attached. Violates the read-only constraint. The adapter has become part of the
   causal chain rather than an interpretive overlay. Most insidious failure mode:
   can happen if adapter predictions are fed back as system inputs.

## Rationalizer Failure and Stance Demotion
The Rationalizer returns StancePrediction<T> with a confidence measure.
The adapter tracks prediction accuracy over a sliding window.
When accuracy drops below a configurable threshold, demotion is triggered:
  intentional -> design -> physical

This prevents the Stance Absolutist anti-pattern mechanically.
The demotion trigger is a pure function of the prediction accuracy window.

## Composition Bridges
- `pandemoniumTap()` - observe winning bids (BehaviorTap over Pandemonium)
- `predictiveLoopTap()` - observe predictions (BehaviorTap over PredictiveHierarchy)
- `narrativeSelfTap()` - observe narrative states (BehaviorTap over NarrativeSelf)
- `stanceAsSelfReport()` - expose prediction accuracy to Observer
- `counterfactualStance()` - hypothetical intentions from hypothetical behavior
  - POLYMORPHIC: adapter works identically on live BehaviorTap or simulated behavior
    from DecoupledSimulator output. Same machinery, different behavior source.
  - Requires Pattern #10 to be implemented first.
  - Maps to TPJ + hippocampus (Buckner & Carroll 2007)

## Factory Functions
- `createIntentionalStanceAdapter<T>(config)` - main factory
- `latestOutputBelief<T>()` - simplest belief strategy
- `trendBelief<T>(windowSize, average)` - windowed belief strategy
- `directionalDesire<T>(direction, threshold)` - directional desire strategy
- `errorMinimizationDesire<T>(extractError)` - error-reduction desire strategy
- `linearRationalizer<T>(interpolate, step)` - simple rationality

## Brain Mappings
- Belief inference: rTPJ (Saxe & Kanwisher 2003)
- Desire inference: mPFC (Amodio & Frith 2006)
- Action prediction: aSTS (Pelphrey et al. 2004)
- Rationality assumption: dmPFC (Van Overwalle 2009)
- Stance demotion: anterior insula / dACC (Menon & Uddin 2010)
- Counterfactual mentalizing: TPJ + hippocampus (Buckner & Carroll 2007)

## Conditions on Pattern #10 (Counterfactuals)
1. No Counterfactual Theater - distributed, not centralized
2. Counterfactuals are transformations, not simulations
3. No privileged access for counterfactual evaluation

## Test Plan: 28 tests (revised from 26)
- Belief inference (5), Desire inference (4), Rationalizer (3)
- Adapter core (5), Stance demotion (4 -- added accuracy window test),
- Composition bridges (5), Anti-Cartesian enforcement (2 -- new), Descriptor (1)

### Critical Anti-Cartesian Tests
1. System behavior identical with and without adapter (Stance-Dependent Controller)
2. BehaviorTap cannot mutate wrapped system (read-only enforcement)
3. Adapter works identically on live vs simulated behavior source (substrate independence)

## Review Notes (2026-02-16 coherence review)
- Added anti-pattern #6 (Stance-Dependent Controller)
- Strengthened Mind Reader description with map/territory distinction
- Specified Rationalizer failure signal and demotion trigger
- Made counterfactualStance() bridge polymorphic over behavior source
- Specified BehaviorTap type-level enforcement
- Added 2 anti-Cartesian enforcement tests
- Confirmed implementation order: Pattern #10 first, then #11
