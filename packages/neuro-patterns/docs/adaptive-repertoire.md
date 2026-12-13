# Adaptive Repertoire

## Intent

A population of cooperative members maps each input to one output per member. The repertoire holds one weight per member. Every cycle a diversity strategy revises the weights, scaled by a learning rate set from outside, and the weights persist across cycles. A cross-check aggregator combines the weighted outputs so uncorrelated errors cancel, and reports how much the members disagree. Grounding: population coding (Georgopoulos et al. 1986; Pouget et al. 2000), ensemble averaging and the Condorcet jury theorem (Krogh & Vedelsby 1995; Breiman 2001), bounded Hebbian plasticity (Hebb 1949; Oja 1982), homeostatic synaptic scaling (Turrigiano 2008), acetylcholine as learning-rate signal (Hasselmo 2006). Competitive selection asks which member is best; the repertoire asks what the members agree on. Members are user-supplied.

## Structure

Roles:

- **Input x**: set from outside each cycle.
- **Member i** (i = 1..N): maps the input to an output `y_i`, numeric or categorical.
- **Weight w_i ≥ 0**: one per member, held by the repertoire, persists across cycles.
- **Learning rate η ≥ 0**: set from outside between cycles.
- **Diversity strategy**: (weights, input, outputs) → proposed revision `d`.
- **Regulator**: weights → regulated weights; owns the budget B and the minimum weight `w_min`.
- **Cross-check aggregator**: (weights, outputs) → (combined output, disagreement).

One cycle:

1. **Respond**: every member maps the input to its output.
2. **Aggregate**: the aggregator combines the outputs under the weights.
3. **Revise**: `w ← max(0, w + η d)`.
4. **Regulate**: the regulator prunes and rescales.

Observables per cycle: member outputs, combined output, disagreement, and the weights after step 4.

### Assumptions

- **A1.** `d` is independent of η. Whether the strategy or the repertoire applies η is Unspecified.
- **A2.** Whether step 2 sees the weights before or after steps 3–4 of the same cycle is Unspecified. Claims hold under both orders.
- **A3.** Aggregators use normalized weights `v_i = w_i / Σ_j w_j` over current members.
- **A4.** The Hebbian strategy moves each weight toward the member's co-activation `c_i`: `d_i = r_i (c_i − w_i)`, with `r_i = r₊` (LTP) when `c_i > w_i` and `r_i = r₋` (LTD) otherwise. The `−w_i` term bounds growth. Claims C1–C8 use `r₊ = r₋ = 1`. Numeric: `c_i = x y_i`; for `x² = 1` this is Oja's rule (Oja 1982). Categorical: bipolar codes against a label carried by the input, `c_i = +1` if `y_i` equals that label, `−1` otherwise.
- **A5.** The regulator sets every `w_i < w_min` to 0, then rescales the rest multiplicatively to `Σ w = B`. A pruned member keeps weight 0, takes no part in aggregation, and a later revision can raise it.
- **A6.** Weighted average: `ȳ = Σ v_i y_i`; disagreement `Ā = Σ v_i (y_i − ȳ)²` (Krogh & Vedelsby ambiguity). Weighted majority vote: the combined output is the label c maximizing `V(c) = Σ_{i: y_i = c} v_i`; disagreement `1 − V(combined)`. Fixtures avoid ties.

## Reference fixtures

Premises are stated for generic members. Ground truth uses:

- **Numeric members**: `y_i = a_i x + e_i`, with gain `a_i` and error `e_i`. Every error is measured against the input: member error `(y_i − x)²`, combined error `(ȳ − x)²`.
- **Categorical members**: binary labels; each member is correct or wrong per input, by a fixed pattern or independently with probability p.
- **Error covariance** over an input sequence `x_1..x_T`: `Ĉ_ij = (1/T) Σ_t e_i(t) e_j(t)`.
- **Hebbian trajectory**: `x = 1`, `e_i = 0`, so `c_i = a_i`; `k = η ∈ (0, 1)`, `Σ w^0 = B`, no member pruned. The Hebbian step is `w ↦ (1 − k) w + k a`; rescaling divides by the constant `(1 − k) B + k Σa`. Hence

  `w^n − w* = ρ^n (w^0 − w*)`, with `w* = B a / Σa` and `ρ = (1 − k) B / ((1 − k) B + k Σa)`.

  For `Σa = B`: `w* = a`, `ρ = 1 − k`, and rescaling is the identity. Without the regulator: `w^n − a = (1 − k)^n (w^0 − a)`. Categorical members with fixed patterns follow the same form with `a_i = c_i ∈ {±1}`.

## Null models

Ablations of the repertoire's mechanism, with members unchanged:

- **N-frozen**: no revision; weights stay at `w^0`.
- **N-reset**: weights return to `w^0` at the start of every cycle.
- **N-rate-ignored**: revisions use a fixed rate regardless of the rate set.
- **N-regulator-absent**: no pruning, no rescaling.
- **N-no-prune**: the regulator rescales but never prunes (`w_min = 0`).
- **N-prune-after-rescale**: the regulator rescales, then prunes.
- **N-no-floor**: revision is `w ← w + η d`, unclamped.
- **N-single-rate**: the Hebbian strategy applies `r₊` in both directions.
- **N-winner-take-all**: the regulator gives the whole budget to the highest-weight member (competitive selection).
- **N-select**: the aggregator outputs a single member's output.
- **N-unweighted**: the aggregator uses `v_i = 1/N`.

Premise violation, members changed:

- **N-correlated**: all members share one error sequence (categorical: all wrong on the same inputs).

## Claims

### C1. Averaging cancels uncorrelated errors

- **Premise**: numeric members; η = 0; over the input sequence, `Ĉ = σ² I`.
- **Guarantee**: the combined error averaged over the sequence is `σ² Σ_i v_i²`; under uniform weights `σ²/N`, strictly below every member's `σ²` for N ≥ 2.
- **Null model**: N-correlated and N-select give `σ²`.
- **Ground truth**: combined error over the sequence `= vᵀ Ĉ v`. Fixture: N = 4, T = 8, `e_i = σ h_i`, `h_i` four distinct non-constant rows of the 8×8 Sylvester Hadamard matrix.

### C2. Disagreement equals the cancelled error

- **Premise**: numeric members; η = 0.
- **Guarantee**: for every input, `(ȳ − x)² = Ē − Ā`, with `Ē = Σ v_i (y_i − x)²` computed from the repertoire's weights and `Ā` the reported disagreement. The combined error falls below the weighted mean member error by exactly the disagreement.
- **Null model**: N-select yields one member's error, which differs from `Ē − Ā` whenever members disagree. N-unweighted breaks the identity (fixture: non-uniform weights, members disagree).
- **Ground truth**: the ambiguity decomposition (Krogh & Vedelsby 1995), an algebraic identity per input.

### C3. The weighted vote follows the weighted majority and amplifies competence

- **Premise**: categorical members; η = 0; binary labels; N odd.
- **Guarantee**: (a) the combined output is the label with the largest weight share, and the disagreement is the weight share outside it. (b) Under uniform weights, with members correct independently with probability `p > 1/2`, the combined output is correct with probability `P_N > p`, increasing in N.
- **Null model**: N-unweighted fails (a) (fixture: weights (0.6, 0.2, 0.2), outputs (A, B, B); expected combined A, disagreement 0.4). N-select and N-correlated give accuracy p.
- **Ground truth**: (a) the vote of the known weighted majority. (b) `P_N = Σ_{k > N/2} C(N, k) p^k (1 − p)^{N−k}` (Condorcet), computed exactly by running the aggregator on all `2^N` correctness patterns, each weighted by its probability.

### C4. Weights persist and compound across cycles

- **Premise**: Hebbian strategy and regulator; input `x = 1`; numeric members with `e_i = 0`, `a_i > w_min`, `Σa = B`; `Σ w^0 = B`, `w^0_i > w_min`, `w^0 ≠ a`; `0 < k < 1`.
- **Guarantee**: after n cycles `w^n = a + (1 − k)^n (w^0 − a)`, so `‖w^n − a‖` strictly decreases with n.
- **Null model**: N-reset keeps `w^n = w^1` for every n. N-frozen keeps `w^0`.
- **Ground truth**: the Hebbian trajectory with `Σa = B`.

### C5. The learning rate scales the revision

- **Premise**: as C4.
- **Guarantee**: at η = 0 the weights stay at `w^0`. The first-cycle change is `w^1 − w^0 = η (a − w^0)`, linear in η. For `0 < η_a < η_b < 1`, `‖w^n − a‖` is strictly smaller under `η_b` after every n ≥ 1. Switching from `η_a` to `η_b` after n cycles gives `w^{n+m} = a + (1 − η_b)^m (1 − η_a)^n (w^0 − a)`.
- **Null model**: N-rate-ignored yields identical trajectories for `η_a` and `η_b`, moves the weights at η = 0, and ignores the switch.
- **Ground truth**: the Hebbian trajectory with `Σa = B`.

### C6. Hebbian revision differentiates members and prunes non-co-activating ones

- **Premise**: Hebbian strategy and regulator; B = 1, `w^0 = (1/3, 1/3, 1/3)`, `w_min = 0.05`, k = 1/2. Numeric fixture: x = 1, `y = (x, x, −x)`. Categorical fixture: members correct, correct, wrong on every input.
- **Guarantee**: after cycle 1, member 3 holds weight 0 and the others (1/2, 1/2); they stay there. From cycle 2 on, the combined output equals the target (weighted average: `ȳ = x`; vote: the input's label) with disagreement 0.
- **Null model**: N-frozen keeps member 3 at weight 1/3: weighted average `ȳ = x/3` with `Ā = 8/9`; vote disagreement 1/3. N-regulator-absent gives (2/3, 2/3, 0) after cycle 1 and converges to (1, 1, 0), off the budget.
- **Ground truth**: the Hebbian step gives `(2/3, 2/3, −1/3)`, floored to `(2/3, 2/3, 0)`; `w_3 < w_min` prunes member 3; rescaling gives (1/2, 1/2, 0), the fixed point `w* = B a / Σa` over the survivors.

### C6b. Pruning cuts members the revision only decays

- **Premise**: as C6, numeric, with `y = (x, x, 0)`: member 3 has co-activation 0, so revision shrinks its weight geometrically without reaching 0.
- **Guarantee**: member 3's weight follows the Hebbian trajectory (`w* = (1/2, 1/2, 0)`, ρ = 1/3) until the first cycle n_p whose revised weight `(1 − k) w_3^{n_p − 1}` falls below `w_min`; from cycle n_p on it is 0 and the others hold (1/2, 1/2). `Σ w = B` after every cycle, including cycle n_p. Fixture: n_p = 3.
- **Null model**: N-no-prune keeps `w_3^n = ρ^n / 3 > 0` for every n. N-prune-after-rescale compares rescaled weights `ρ^n / 3` with `w_min`, so it prunes at cycle 2 with `Σ w = 1 − ρ^2 / 3 < B`.
- **Ground truth**: the Hebbian trajectory with `w* = B a / Σa`, `ρ = (1 − k) B / ((1 − k) B + k Σa)`; revised weights `(1 − k) ρ^{n−1} / 3` = 1/6, 1/18, 1/54 for n = 1, 2, 3.

### C7. The regulator holds the budget and keeps the repertoire plural

- **Premise**: Hebbian strategy and regulator; input `x = 1`; numeric members with `e_i = 0`, every `a_i > 0`, `Σa ≠ B`. Fixture: `a = (2, 1, 1)`, B = 1, `w^0 = (1/3, 1/3, 1/3)`, `w_min = 0.05`, k = 1/2.
- **Guarantee**: `Σ w = B` after every cycle, and `w^n = w* + ρ^n (w^0 − w*)` with `w* = (1/2, 1/4, 1/4)`, ρ = 1/5: every co-activating member keeps a non-zero weight proportional to its gain.
- **Null model**: N-regulator-absent converges to `a`, total weight 4. N-winner-take-all reaches (1, 0, 0).
- **Ground truth**: the Hebbian trajectory with `w* = B a / Σa`, `ρ = (1 − k) B / ((1 − k) B + k Σa)`.

### C8. Revision keeps weights non-negative

- **Premise**: Hebbian strategy, no regulator; x = 1; numeric `y = (x, x, −x)`, so `c = (1, 1, −1)`; `w^0 = (1/3, 1/3, 1/3)`, k = 1/2.
- **Guarantee**: every weight is ≥ 0 after every cycle. Member 3's weight is 0 from cycle 1 on; members 1 and 2 follow `w^n = 1 + (1 − k)^n (w^0 − 1)`.
- **Null model**: N-no-floor gives `w_3^n = −1 + (1 − k)^n (w^0_3 + 1)`: −1/3 after cycle 1, converging to −1.
- **Ground truth**: `max(0, w + η d)` with `d = c − w`; for member 3, `1/3 + (1/2)(−1 − 1/3) = −1/3`, floored to 0, and `d_3 = −1 < 0` keeps it there.

### C9. LTP and LTD rates set learning and forgetting speeds independently

- **Premise**: Hebbian strategy, no regulator; η = 1; two members with constant outputs `y = (1, −1)`; `w^0 = (1, 0)`; input `x = −1` every cycle, so `c = (−1, 1)`: member 1 stops co-activating, member 2 starts.
- **Guarantee**: member 1 falls as `w_1^m = max(0, −1 + 2 (1 − r₋)^m)`, set by `r₋` alone; member 2 rises as `w_2^m = 1 − (1 − r₊)^m`, set by `r₊` alone. Both end at (0, 1) for every pair of rates in (0, 1]. Fixture: rates (r₊, r₋) ∈ {(1/2, 1/4), (1/2, 1/2), (1/4, 1/4)}; changing `r₊` leaves member 1's trajectory unchanged, changing `r₋` leaves member 2's.
- **Null model**: N-single-rate makes member 1 fall as `max(0, −1 + 2 (1 − r₊)^m)`, so changing `r₊` changes it.
- **Ground truth**: `w ← max(0, w + r (c − w))` per member, with `r` chosen by the sign of `c − w`; member 1 has `c < w` on every cycle, member 2 `c > w`.
