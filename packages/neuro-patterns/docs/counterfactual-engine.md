# Counterfactual Engine

## Intent

The engine asks "what if?" of the current state. Generators propose interventions on the actual state; each yields a hypothetical state (Pearl's do-operator; Pearl 2009). A forward model simulates the hypothetical and the actual state offline, without learning from either (simulation theory, Hesslow 2002; emulators, Grush 2004). An evaluator scores each simulated outcome against the actual outcome, and the engine returns the highest-scoring scenarios within a budget. Generation follows the signals that trigger counterfactual thought: surprise, self-model divergence, narrative turning points, exploratory drive (Roese 1997; Byrne 2016). Scored outcomes become memory traces whose priority grows with their contrast, as regret and relief tag experience (Coricelli et al. 2005). Simulator, interventions, and evaluator are user-supplied.

## Structure

Roles:

- **Actual state a**: set from outside each evaluation.
- **Context**: signals from composed patterns: prediction-error magnitudes `e`, divergence magnitudes `g`, narrative episodes, exploration breadth `β`.
- **Intervention**: state → state; holds no reference to the state it is applied to.
- **Generator**: (a, context) → scenarios. A scenario holds a, its interventions, and the hypothetical `h = do(a)`.
- **Simulator f**: state → outcome; holds the model.
- **Evaluator**: (simulated outcome, actual outcome) → contrastive value `v`; higher ranks first.
- **Budget K**: number of outcomes returned.

One evaluation:

1. **Generate**: every generator proposes scenarios.
2. **Simulate**: `f(h)` for every scenario, and `f(a)`.
3. **Contrast**: `v = contrast(f(h), f(a))`.
4. **Rank**: sort by v, descending; return the first K.

Observables per evaluation: the returned outcomes `(scenario, f(h), f(a), v)`, and the simulator's model before and after.

The trace bridge maps outcomes to memory traces: content `f(h)`, priority `s v` for a scale `s`.

### Assumptions

- **A1.** f is deterministic. The engine takes a as given; abduction of exogenous noise, Pearl's first step, lies outside it.
- **A2.** With a [predictive layer](./predictive-loop.md) as simulator, a and h are states of that layer, and outcomes are signals of the level below.
- **A3.** The order of outcomes with equal v is Unspecified. Fixtures avoid ties.

## Reference fixtures

Premises are stated for generic parts. Ground truth uses `T = number` and:

- **Reference layer**: `predict(s) = w s + b`; `update` changes w, b, and the state. Simulated through the layer, `f(s) = w s + b`.
- **Evaluator**: `v = |f(h) − f(a)|`.
- **Shift interventions**: `do_δ(s) = s + δ`. Magnitude-driven generators shift entry j by `δ_j`.

## Null models

Ablations of the engine and its built-in parts (layer simulator, generators, trace bridge), with user-supplied parts unchanged:

- **N-coupled**: the layer simulator calls `update` with the error of each simulated outcome against the prediction from the layer's state.
- **N-raw-actual**: the evaluator receives a in place of `f(a)`.
- **N-truncate-first**: the engine keeps the first K scenarios generated, then simulates and ranks them.
- **N-unsorted**: the engine returns the first K outcomes in generation order.
- **N-magnitude-blind**: magnitude-driven generators take entries in index order.
- **N-breadth-ignored**: the stochastic generator passes β = 1 regardless of the context.
- **N-flat-priority**: the trace bridge gives every trace priority s.

## Claims

### C1. Simulation is offline

- **Premise**: the layer simulator over a layer whose `update` changes its prediction.
- **Guarantee**: evaluations leave the layer's state and `predict` unchanged. A hierarchy over the layer then runs the same sweeps as a twin that never evaluated. Repeated evaluations with equal arguments return equal outcomes.
- **Null model**: N-coupled changes `predict`; the hierarchy diverges from its twin, and a second evaluation returns other outcomes.
- **Ground truth**: the twin hierarchy.

### C2. The contrast isolates the intervention's effect

- **Premise**: reference layer and evaluator; shift interventions.
- **Guarantee**: every outcome has actual outcome `f(a)` and `v = |w δ|`, independent of a and b. The identity intervention (δ = 0) scores 0.
- **Null model**: N-raw-actual scores `|w (a + δ) + b − a|`, which depends on b and scores the identity intervention `|(w − 1) a + b| > 0` (fixture).
- **Ground truth**: `f(a + δ) − f(a) = w δ`.

### C3. The budget keeps the highest-contrast scenarios across generators

- **Premise**: two generators; S > K scenarios in total; the highest-v scenario comes from the second generator.
- **Guarantee**: the engine simulates all S scenarios and returns the K with the largest v, in descending v.
- **Null model**: N-truncate-first drops the highest-v scenario. N-unsorted returns the K first generated, in generation order.
- **Ground truth**: all S values of v, sorted.

### C4. Exploration targets the largest signals

- **Premise**: the error-driven and divergence-driven generators with topK = k; `e` and `g` with distinct absolute values; the largest `|e_j|` is negative and at the last index.
- **Guarantee**: each generator intervenes on the k indices of its own signal with the largest absolute value, in descending order. The error-driven generator ignores `g`; the divergence-driven generator ignores `e`.
- **Null model**: N-magnitude-blind intervenes on indices 0..k−1.
- **Ground truth**: indices sorted by `|e_j|`, `|g_j|`.

### C5. Exploration breadth sets the perturbation scale

- **Premise**: the stochastic generator with `perturb(a, β) = do_{β u_i}` for the i-th call, `u_i ≠ 0` a fixed sequence; reference layer and evaluator.
- **Guarantee**: hypothetical i is `a + β u_i` and scores `|w β u_i|`, linear in β. At β = 0 every hypothetical equals a and scores 0.
- **Null model**: N-breadth-ignored yields the same hypotheticals for every β.
- **Ground truth**: the closed form above.

### C6. Contrast sets memory priority

- **Premise**: the trace bridge with scale `s > 0` and a fixed clock.
- **Guarantee**: trace i holds `f(h_i)` with priority `s v_i`, so a scenario with larger v yields a higher-priority trace.
- **Null model**: N-flat-priority gives equal priority to outcomes with different v.
- **Ground truth**: `s v_i`.
