# Predictive Loop

## Intent

A hierarchy of layers infers the causes of its input. Predictions flow top-down, prediction errors flow bottom-up, and each layer revises its state to reduce the errors it sees. Repeated sweeps minimize total precision-weighted prediction error, which under Gaussian assumptions is variational free energy (Rao & Ballard 1999; Friston 2005; Helmholtz machine, Dayan et al. 1995). Layers are user-supplied. The hierarchy orchestrates them and owns the precision.

## Structure

Roles:

- **Input**: the level-0 signal, set from outside, fixed during a sweep.
- **Layer k** (k = 1..L): holds a state, which is the level-k signal. Owns three rules:
  - prediction: state → prediction of the level-(k−1) signal;
  - error: (level-(k−1) signal, prediction) → error at level k−1;
  - update: (state, weighted errors) → new state.
- **Hierarchy**: orders the layers, runs sweeps, owns the precision.
- **Precision π ≥ 0**: scalar gain on prediction errors. Other components set it between sweeps.

One sweep:

1. **Top-down**: every layer k predicts the level-(k−1) signal.
2. **Error**: layer k's error rule compares the level-(k−1) signal with that prediction.
3. **Bottom-up and update**: layer k updates from π, the error at level k−1 (on its own prediction), and the error at level k (on the prediction it received; absent for layer L).

Observables per sweep: the errors it computed, every layer's state after its update, and layer 1's prediction (the input prediction, the hierarchy's output).

### Assumptions

- **A1.** Sweeps infer states. Weight learning, if a layer does it, belongs to its update rule and lies outside these claims.
- **A2.** Each layer predicts the level directly below (Rao & Ballard).
- **A3.** The layer's update rule scales every prediction error by π, since F weights errors by π (P-descent). A prior internal to a layer is unscaled.
- **A4.** Whether a layer's update sees states already updated in the same sweep is Unspecified. Claims hold under both orders; order-sensitive claims use L = 1.

## Reference layers

Premises are stated for generic layers. Ground truth uses linear-Gaussian layers:

- prediction of level k−1: `W_k μ_k`
- error at level k−1: `ε_{k−1} = s_{k−1} − W_k μ_k`, with `s_0 = x` (input) and `s_k = μ_k`
- top-layer prior: mean `m`, weight `λ ≥ 0`, internal to layer L
- free energy: `F(μ; x, π) = (π/2) Σ_{k=0}^{L−1} ‖ε_k‖² + (λ/2) ‖μ_L − m‖²`
- update: `μ_k ← μ_k − η ∂F/∂μ_k = μ_k + η (π W_kᵀ ε_{k−1} − π ε_k − λ (μ_L − m))`, where the `π ε_k` term is absent for k = L and the `λ` term present only for k = L

Fixtures choose `W_k` and `λ` so that F is strictly convex in the stacked state `μ = (μ_1..μ_L)`. Then `μ*(x, π)` is the unique solution of the linear system `∇F = 0`, and `F* = F(μ*)`. Step size `η < 2/ℓ`, ℓ the largest eigenvalue of `∇²F`. Initial state `μ_0 = 0` unless stated.

**P-descent** (generic premise): each layer's update is a descent step on F with respect to its own state, with step size below the stability bound. Reference layers satisfy it.

## Null models

Ablations of the hierarchy's mechanism, with layers unchanged:

- **N-frozen**: no layer updates.
- **N-no-ascent**: no layer receives the error at the level below it.
- **N-no-descent**: no layer receives a prediction from above.
- **N-truncated**: only layer 1 updates; higher layers keep their initial state.
- **N-precision-ignored**: updates receive π = 1 regardless of the precision set.
- **N-latched**: updates stop after the first convergence.

## Claims

"Converges" means `‖μ_n − μ*‖` falls below a test tolerance within a sweep count derived from the contraction rate of the reference update.

### C1. Sweeps minimize free energy

- **Premise**: P-descent.
- **Guarantee**: with the input fixed, F is non-increasing across sweeps, μ converges to μ*, and F converges to F*.
- **Null model**: N-frozen keeps F at `F(μ_0) > F*`. N-no-ascent keeps μ at 0 for `m = 0`. N-no-descent converges to a point other than μ* (fixture: L = 2, λ > 0, where `μ*_1` differs from the level-1 least-squares solution).
- **Ground truth**: μ* from `∇F = 0`; monotone descent from gradient-descent theory under the step bound.

### C2. Errors carry the input to the top

- **Premise**: P-descent; L ≥ 2; λ > 0.
- **Guarantee**: for inputs `x ≠ x'`, the converged top states differ by `μ*_L(x) − μ*_L(x')`, non-zero in the fixture.
- **Null model**: N-no-ascent converges `μ_L` to m for every input.
- **Ground truth**: `μ*(x) − μ*(x') = (∇²F)⁻¹ (b(x) − b(x'))`, b the linear term of F.

### C3. Top-down predictions constrain lower levels

- **Premise**: P-descent; L = 2; λ > 0.
- **Guarantee**: changing the top prior from m to m' shifts the converged `μ_1` and the input prediction `W_1 μ_1` by `μ*_1(m') − μ*_1(m)`, non-zero in the fixture.
- **Null model**: N-no-descent converges `μ_1` to the level-1 least-squares solution `(W_1ᵀW_1)⁻¹ W_1ᵀ x`, independent of m.
- **Ground truth**: μ* from `∇F = 0` for m and m'.

### C4. Higher levels explain what lower levels cannot

- **Premise**: P-descent; L = 2; λ = 0; `W_1`, `W_2` full column rank; input generated by the hierarchy's own model, `x = W_1 W_2 z`.
- **Guarantee**: every level's error converges to 0 and `μ_2` converges to z: the top layer recovers the input's cause.
- **Null model**: N-truncated holds layer 2's prediction at 0, so layer 1 converges to `(W_1ᵀW_1 + I)⁻¹ W_1ᵀ x` with input-level error `> 0` for `x ≠ 0`. N-no-ascent keeps `μ_2` at 0.
- **Ground truth**: `μ* = (W_2 z, z)`, `F* = 0`, unique by strict convexity.

### C5. Precision sets the rate of error-driven change

- **Premise**: P-descent; L = 1; λ = 0; `W_1` full column rank, so `μ* = W_1⁺ x` for every π > 0.
- **Guarantee**: for `0 < π_a < π_b` with `η π_b σ_max ≤ 1` (σ_max the largest eigenvalue of `W_1ᵀW_1`) and `μ_0 ≠ μ*`, `‖μ_n − μ*‖` after every n ≥ 1 sweeps is strictly smaller under `π_b`. At π = 0 the state stays at `μ_0`.
- **Null model**: N-precision-ignored yields identical trajectories for `π_a` and `π_b`, and moves the state at π = 0.
- **Ground truth**: `μ_n − μ* = (I − η π W_1ᵀW_1)ⁿ (μ_0 − μ*)`.

### C6. Precision sets the balance of prior and evidence

- **Premise**: P-descent; L = 1; λ > 0; `x − W_1 m` has a non-zero component in the range of `W_1`.
- **Guarantee**: the converged state is `μ*(π) = (π W_1ᵀW_1 + λI)⁻¹ (π W_1ᵀ x + λ m)`. As π increases, the converged input-level error `‖x − W_1 μ*‖` strictly decreases and `‖μ* − m‖` strictly increases; `μ*` tends to m as π → 0 and to `W_1⁺ x` as π → ∞.
- **Null model**: N-precision-ignored converges to the same state for every π.
- **Ground truth**: the closed form above.

### C7. The hierarchy adapts after the input changes

- **Premise**: P-descent; F strictly convex for both inputs.
- **Guarantee**: after convergence on `x_a`, switch the input to `x_b` (fixture: `W_1 μ*_1(x_a) ≠ 0`). The input-level error of the first sweep on `x_b` equals `x_b − W_1 μ*_1(x_a)`: the hierarchy predicts from its current model. States then converge to `μ*(x_b)`, the fixed point a fresh hierarchy reaches on `x_b`.
- **Null model**: N-latched keeps the states at `μ*(x_a)`. N-frozen keeps them at `μ_0`; neither reaches `μ*(x_b)`.
- **Ground truth**: `μ*(x_a)`, `μ*(x_b)` from `∇F = 0`.
