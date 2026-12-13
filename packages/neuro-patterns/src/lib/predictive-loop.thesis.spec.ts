/**
 * Thesis tests for docs/predictive-loop.md.
 *
 * Each claim is a measurement over a hierarchy factory. The real factory must
 * meet the guarantee against the spec's closed forms; each named null model
 * (a mutant hierarchy) must not. `ablated('none')` is a control: the sweep
 * written from the JSDoc, used to validate fixtures and ground truth.
 *
 * Reference layers are the spec's linear-Gaussian layers with `T = number[]`:
 * `predict(μ) = W_k μ`, `computeError(p, s) = s − p`, and `update` applies the
 * spec's update with `errorBelow = ε_{k−1}`, `errorAbove = ε_k`, both weighted
 * by the precision passed; the top-layer prior is unweighted (A3).
 * `CycleTrace.errors[i]` is ε_i.
 */
import {
  createPredictiveHierarchy,
  type CycleTrace,
  type PredictiveHierarchy,
  type PredictiveLayer,
  type SettleOptions,
  type SettlingTrace,
} from './predictive-loop.js';

type HierarchyFactory = typeof createPredictiveHierarchy;

// ---------------------------------------------------------------- linear algebra

type Vec = number[];
type Mat = number[][];

const zeros = (n: number): Vec => Array.from({ length: n }, () => 0);
const identity = (n: number): Mat =>
  Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
const dot = (a: Vec, b: Vec): number => a.reduce((s, v, i) => s + v * b[i], 0);
const add = (a: Vec, b: Vec): Vec => a.map((v, i) => v + b[i]);
const sub = (a: Vec, b: Vec): Vec => a.map((v, i) => v - b[i]);
const scale = (c: number, a: Vec): Vec => a.map((v) => c * v);
const norm = (a: Vec): number => Math.sqrt(dot(a, a));
const dist = (a: Vec, b: Vec): number => norm(sub(a, b));
const transpose = (A: Mat): Mat => A[0].map((_, j) => A.map((row) => row[j]));
const matVec = (A: Mat, v: Vec): Vec => A.map((row) => dot(row, v));
const matMul = (A: Mat, B: Mat): Mat => A.map((row) => transpose(B).map((col) => dot(row, col)));
const matAdd = (A: Mat, B: Mat): Mat => A.map((row, i) => add(row, B[i]));
const matScale = (c: number, A: Mat): Mat => A.map((row) => scale(c, row));
const gram = (W: Mat): Mat => matMul(transpose(W), W);

/** Gauss–Jordan elimination with partial pivoting. */
function solve(A: Mat, b: Vec): Vec {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / M[c][c];
      M[r] = M[r].map((v, j) => v - f * M[c][j]);
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/** Largest eigenvalue of a symmetric PSD matrix (power iteration). */
function largestEigenvalue(A: Mat): number {
  let v = A.map((_, i) => Math.sqrt(i + 2));
  for (let i = 0; i < 2000; i++) {
    const w = matVec(A, v);
    const n = norm(w);
    if (n === 0) return 0;
    v = scale(1 / n, w);
  }
  return dot(v, matVec(A, v));
}

/** Extreme eigenvalues of a symmetric PSD matrix. */
function eigenRange(A: Mat): { min: number; max: number } {
  const max = largestEigenvalue(A);
  const shifted = matAdd(matScale(max, identity(A.length)), matScale(-1, A));
  return { min: max - largestEigenvalue(shifted), max };
}

// ---------------------------------------------------------------- spec model

/** Linear-Gaussian hierarchy: `W[k]` is the spec's `W_{k+1}`; prior on the top layer. */
interface Fixture {
  W: Mat[];
  lambda: number;
  m: Vec;
}

const dimsOf = (fx: Fixture): number[] => fx.W.map((W) => W[0].length);

function unstack(v: Vec, dims: number[]): Vec[] {
  let o = 0;
  return dims.map((d) => v.slice(o, (o += d)));
}

/** `F(μ) = ½ μᵀHμ − bᵀμ + const`, so `∇F = Hμ − b` and `∇²F = H`. */
function quadratic(fx: Fixture, x: Vec, pi: number): { H: Mat; b: Vec } {
  const d = dimsOf(fx);
  const off = d.map((_, k) => d.slice(0, k).reduce((s, n) => s + n, 0));
  const n = d.reduce((s, v) => s + v, 0);
  const H = Array.from({ length: n }, () => zeros(n));
  const b = zeros(n);
  const block = (r0: number, c0: number, B: Mat, c: number) =>
    B.forEach((row, i) => row.forEach((v, j) => (H[r0 + i][c0 + j] += c * v)));
  fx.W.forEach((W, k) => {
    block(off[k], off[k], gram(W), pi);
    if (k === 0) {
      matVec(transpose(W), x).forEach((v, i) => (b[i] += pi * v));
    } else {
      block(off[k - 1], off[k - 1], identity(d[k - 1]), pi);
      block(off[k - 1], off[k], W, -pi);
      block(off[k], off[k - 1], transpose(W), -pi);
    }
  });
  const top = fx.W.length - 1;
  block(off[top], off[top], identity(d[top]), fx.lambda);
  fx.m.forEach((v, i) => (b[off[top] + i] += fx.lambda * v));
  return { H, b };
}

/** μ*(x, π): the solution of ∇F = 0. */
const optimum = (fx: Fixture, x: Vec, pi: number): Vec[] => {
  const { H, b } = quadratic(fx, x, pi);
  return unstack(solve(H, b), dimsOf(fx));
};

/** `F(μ; x, π) = (π/2) Σ ‖ε_k‖² + (λ/2) ‖μ_L − m‖²`. */
function freeEnergy(fx: Fixture, x: Vec, pi: number, mu: Vec[]): number {
  const top = fx.W.length - 1;
  const data = fx.W.reduce((s, W, k) => {
    const e = sub(k === 0 ? x : mu[k - 1], matVec(W, mu[k]));
    return s + (pi / 2) * dot(e, e);
  }, 0);
  const p = sub(mu[top], fx.m);
  return data + (fx.lambda / 2) * dot(p, p);
}

/** Step size `1/ℓ < 2/ℓ`, ℓ the largest eigenvalue of ∇²F. */
const stepSize = (H: Mat): number => 1 / eigenRange(H).max;

/**
 * Sweeps for `x ← x − η(Hx − b)` to bring `d0` below `tol`: from the contraction
 * rate `ρ = max |1 − η·eig(H)|`, doubled to absorb eigenvalue estimation error.
 */
function sweepsFor(H: Mat, eta: number, d0: number, tol: number): number {
  if (d0 <= tol) return 1;
  const { min, max } = eigenRange(H);
  const rho = Math.max(Math.abs(1 - eta * min), Math.abs(1 - eta * max));
  return Math.max(1, 2 * Math.ceil(Math.log(tol / d0) / Math.log(rho)));
}

const TOL = 1e-9;
const SWEEP_TOL = TOL / 10;
/** Errors and predictions are linear in the state; allow for ‖W‖. */
const ERR_TOL = 1e-7;

// ---------------------------------------------------------------- reference layers

class ReferenceLayer implements PredictiveLayer<Vec> {
  private mu: Vec;

  constructor(
    private readonly W: Mat,
    private readonly eta: number,
    private readonly prior: { lambda: number; m: Vec } | undefined,
  ) {
    this.mu = zeros(W[0].length);
  }

  predict(state: Vec): Vec {
    return matVec(this.W, state);
  }

  computeError(prediction: Vec, signal: Vec): Vec {
    return sub(signal, prediction);
  }

  /** `μ_k ← μ_k + η (π W_kᵀ ε_{k−1} − π ε_k − λ (μ_L − m))`. */
  update(errorBelow: Vec, errorAbove: Vec | undefined, precision: number): void {
    let step = scale(precision, matVec(transpose(this.W), errorBelow));
    if (errorAbove) step = sub(step, scale(precision, errorAbove));
    if (this.prior) step = sub(step, scale(this.prior.lambda, sub(this.mu, this.prior.m)));
    this.mu = add(this.mu, scale(this.eta, step));
  }

  state(): Vec {
    return [...this.mu];
  }
}

const referenceLayers = (fx: Fixture, eta: number): ReferenceLayer[] =>
  fx.W.map(
    (W, i) =>
      new ReferenceLayer(W, eta, i === fx.W.length - 1 ? { lambda: fx.lambda, m: fx.m } : undefined),
  );

const statesOf = (layers: PredictiveLayer<Vec>[]): Vec[] => layers.map((l) => l.state());
const stateDist = (a: Vec[], b: Vec[]): number => dist(a.flat(), b.flat());
const lastIteration = <T>(trace: SettlingTrace<T>): CycleTrace<T> =>
  trace.iterations[trace.iterations.length - 1];

// ---------------------------------------------------------------- null models

type Ablation =
  | 'none'
  | 'frozen'
  | 'no-ascent'
  | 'no-descent'
  | 'truncated'
  | 'precision-ignored'
  | 'latched';

/** The sweep of `createPredictiveHierarchy`'s JSDoc with one step ablated. */
function ablated(ablation: Ablation): HierarchyFactory {
  return <T>(layers: PredictiveLayer<T>[]): PredictiveHierarchy<T> => {
    let precision = 1;
    let latched = false;
    const top = layers.length - 1;

    const processWithTrace = (input: T): CycleTrace<T> => {
      const before = layers.map((l) => l.state());
      const signals = [input, ...before.slice(0, top)];
      const predictions = layers.map((l, i) => l.predict(before[i]));
      const errors = layers.map((l, i) => l.computeError(predictions[i], signals[i]));
      if (ablation !== 'frozen' && !latched) {
        layers.forEach((layer, i) => {
          if (ablation === 'truncated' && i > 0) return;
          // N-no-ascent: the layer's prediction stands in for the signal below.
          const below =
            ablation === 'no-ascent' ? layer.computeError(predictions[i], predictions[i]) : errors[i];
          // N-no-descent: no layer receives a prediction from above.
          const above = ablation === 'no-descent' || i === top ? undefined : errors[i + 1];
          layer.update(below, above, ablation === 'precision-ignored' ? 1 : precision);
        });
      }
      const states = layers.map((l) => l.state());
      return { signals, predictions, errors, states, output: layers[0].predict(states[0]) };
    };

    const settle = (input: T, options: SettleOptions<T>): SettlingTrace<T> => {
      const iterations: CycleTrace<T>[] = [];
      let converged = false;
      for (let n = 0; n < options.maxIterations; n++) {
        const trace = processWithTrace(input);
        iterations.push(trace);
        if (options.hasConverged?.(trace.errors, n)) {
          converged = true;
          if (ablation === 'latched') latched = true;
          break;
        }
      }
      return {
        iterations,
        converged,
        iterationCount: iterations.length,
        output: iterations[iterations.length - 1].output,
      };
    };

    return {
      layers,
      process: (input) => processWithTrace(input).output,
      processWithTrace,
      settle,
      setPrecision: (g) => {
        precision = g;
      },
      precision: () => precision,
    };
  };
}

const subjects: [string, HierarchyFactory][] = [
  ['createPredictiveHierarchy', createPredictiveHierarchy],
  ['control (JSDoc sweep, no ablation)', ablated('none')],
];

// ---------------------------------------------------------------- measurements

function converge(factory: HierarchyFactory, fx: Fixture, x: Vec, pi: number, eta: number, sweeps: number) {
  const h = factory(referenceLayers(fx, eta));
  h.setPrecision(pi);
  const trace = h.settle(x, { maxIterations: sweeps });
  const last = lastIteration(trace);
  return { mu: last.states, last, output: trace.output };
}

/** C1: F before the first sweep and after every sweep, and the final state. */
function measureDescent(factory: HierarchyFactory, fx: Fixture, x: Vec, eta: number, sweeps: number) {
  const layers = referenceLayers(fx, eta);
  const h = factory(layers);
  h.setPrecision(1);
  let mu = statesOf(layers);
  const F = [freeEnergy(fx, x, 1, mu)];
  for (let n = 0; n < sweeps; n++) {
    mu = h.processWithTrace(x).states;
    F.push(freeEnergy(fx, x, 1, mu));
  }
  return { F, mu };
}

/** C2: converged top states for two inputs. */
function measureAscent(factory: HierarchyFactory, fx: Fixture, x: Vec, x2: Vec, eta: number, sweeps: number) {
  const top = fx.W.length - 1;
  const a = converge(factory, fx, x, 1, eta, sweeps).mu[top];
  const b = converge(factory, fx, x2, 1, eta, sweeps).mu[top];
  return { top: [a, b], shift: sub(a, b) };
}

/** C3: converged μ_1 and input prediction for two top priors. */
function measurePriorShift(
  factory: HierarchyFactory,
  fx: Fixture,
  m2: Vec,
  x: Vec,
  eta: number,
  sweeps: number,
) {
  const a = converge(factory, fx, x, 1, eta, sweeps);
  const b = converge(factory, { ...fx, m: m2 }, x, 1, eta, sweeps);
  return {
    mu1: [a.mu[0], b.mu[0]],
    shift: sub(b.mu[0], a.mu[0]),
    outputShift: sub(b.output, a.output),
  };
}

/** C4: last sweep's level errors and the converged states. */
function measureExplanation(factory: HierarchyFactory, fx: Fixture, x: Vec, eta: number, sweeps: number) {
  const { mu, last } = converge(factory, fx, x, 1, eta, sweeps);
  return { errors: last.errors, mu };
}

/** C5: layer-1 state after each of `sweeps` sweeps under π (index 0 is μ_0). */
function measureTrajectory(
  factory: HierarchyFactory,
  fx: Fixture,
  x: Vec,
  pi: number,
  eta: number,
  sweeps: number,
): Vec[] {
  const layers = referenceLayers(fx, eta);
  const h = factory(layers);
  h.setPrecision(pi);
  const trajectory = [statesOf(layers)[0]];
  for (let n = 0; n < sweeps; n++) trajectory.push(h.processWithTrace(x).states[0]);
  return trajectory;
}

/** C7: converge on x_a, switch to x_b. */
function measureAdaptation(
  factory: HierarchyFactory,
  fx: Fixture,
  xa: Vec,
  xb: Vec,
  eta: number,
  sweeps: number,
) {
  const targetA = optimum(fx, xa, 1);
  const layers = referenceLayers(fx, eta);
  const h = factory(layers);
  h.setPrecision(1);
  const onA = h.settle(xa, {
    maxIterations: sweeps,
    hasConverged: () => stateDist(statesOf(layers), targetA) < TOL,
  });
  const firstInputError = h.processWithTrace(xb).errors[0];
  const onB = h.settle(xb, { maxIterations: sweeps });
  const fresh = converge(factory, fx, xb, 1, eta, sweeps);
  return {
    atSwitch: lastIteration(onA).states,
    firstInputError,
    mu: lastIteration(onB).states,
    freshMu: fresh.mu,
  };
}

// ---------------------------------------------------------------- fixtures

const W1: Mat = [
  [1, 0],
  [0, 1],
  [1, 1],
];
const W2: Mat = [[1], [2]];
const X: Vec = [1, 2, 0];
const X2: Vec = [0, 1, 3];

const leastSquares = (W: Mat, x: Vec): Vec => solve(gram(W), matVec(transpose(W), x));

// ---------------------------------------------------------------- claims

describe('C1. Sweeps minimize free energy', () => {
  const fx: Fixture = { W: [W1, W2], lambda: 1, m: [0] };
  const { H } = quadratic(fx, X, 1);
  const eta = stepSize(H);
  const muStar = optimum(fx, X, 1);
  const fStar = freeEnergy(fx, X, 1, muStar);
  const ls = leastSquares(W1, X);
  const sweeps = Math.max(
    sweepsFor(H, eta, norm(muStar.flat()), SWEEP_TOL),
    sweepsFor(gram(W1), eta, norm(ls), SWEEP_TOL),
  );

  it('fixture: F strictly convex, μ*_1 differs from the level-1 least-squares solution', () => {
    expect(eigenRange(H).min).toBeGreaterThan(0);
    expect(dist(muStar[0], ls)).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s: F is non-increasing, μ → μ*, F → F*', (_, factory) => {
    const { F, mu } = measureDescent(factory, fx, X, eta, sweeps);
    F.slice(1).forEach((f, n) => expect(f).toBeLessThanOrEqual(F[n] + 1e-12));
    expect(stateDist(mu, muStar)).toBeLessThan(TOL);
    expect(Math.abs(F[F.length - 1] - fStar)).toBeLessThan(TOL);
  });

  it('N-frozen keeps F at F(μ_0) > F*', () => {
    const { F } = measureDescent(ablated('frozen'), fx, X, eta, sweeps);
    expect(F[0]).toBeGreaterThan(fStar + 1e-3);
    F.forEach((f) => expect(f).toBe(F[0]));
  });

  it('N-no-ascent keeps μ at 0 for m = 0', () => {
    const { mu } = measureDescent(ablated('no-ascent'), fx, X, eta, sweeps);
    expect(norm(mu.flat())).toBe(0);
    expect(stateDist(mu, muStar)).toBeGreaterThan(1e-3);
  });

  it('N-no-descent converges to a point other than μ*', () => {
    const { mu } = measureDescent(ablated('no-descent'), fx, X, eta, sweeps);
    expect(dist(mu[0], ls)).toBeLessThan(TOL);
    expect(stateDist(mu, muStar)).toBeGreaterThan(1e-3);
  });
});

describe('C2. Errors carry the input to the top', () => {
  const fx: Fixture = { W: [W1, W2], lambda: 1, m: [0.5] };
  const top = fx.W.length - 1;
  const { H, b } = quadratic(fx, X, 1);
  const b2 = quadratic(fx, X2, 1).b;
  const expected = unstack(solve(H, sub(b, b2)), dimsOf(fx))[top];
  const eta = stepSize(H);
  const sweeps = Math.max(
    sweepsFor(H, eta, Math.max(norm(optimum(fx, X, 1).flat()), norm(optimum(fx, X2, 1).flat())), SWEEP_TOL),
    sweepsFor([[fx.lambda]], eta, norm(fx.m), SWEEP_TOL),
  );

  it('fixture: μ*_L(x) − μ*_L(x′) is non-zero', () => {
    expect(eigenRange(H).min).toBeGreaterThan(0);
    expect(norm(expected)).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s: converged top states differ by (∇²F)⁻¹(b(x) − b(x′)), top block', (_, factory) => {
    const { shift } = measureAscent(factory, fx, X, X2, eta, sweeps);
    expect(dist(shift, expected)).toBeLessThan(TOL);
  });

  it('N-no-ascent converges μ_L to m for every input', () => {
    const { top: tops, shift } = measureAscent(ablated('no-ascent'), fx, X, X2, eta, sweeps);
    tops.forEach((t) => expect(dist(t, fx.m)).toBeLessThan(TOL));
    expect(dist(shift, expected)).toBeGreaterThan(1e-3);
  });
});

describe('C3. Top-down predictions constrain lower levels', () => {
  const fx: Fixture = { W: [W1, W2], lambda: 1, m: [0] };
  const m2: Vec = [1];
  const { H } = quadratic(fx, X, 1);
  const muA = optimum(fx, X, 1);
  const muB = optimum({ ...fx, m: m2 }, X, 1);
  const expected = sub(muB[0], muA[0]);
  const ls = leastSquares(W1, X);
  const eta = stepSize(H);
  const sweeps = Math.max(
    sweepsFor(H, eta, Math.max(norm(muA.flat()), norm(muB.flat())), SWEEP_TOL),
    sweepsFor(gram(W1), eta, norm(ls), SWEEP_TOL),
  );

  it('fixture: μ*_1(m′) − μ*_1(m) is non-zero', () => {
    expect(eigenRange(H).min).toBeGreaterThan(0);
    expect(norm(expected)).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s: the prior shifts μ_1 and the input prediction W_1 μ_1', (_, factory) => {
    const { shift, outputShift } = measurePriorShift(factory, fx, m2, X, eta, sweeps);
    expect(dist(shift, expected)).toBeLessThan(TOL);
    expect(dist(outputShift, matVec(W1, expected))).toBeLessThan(ERR_TOL);
  });

  it('N-no-descent converges μ_1 to the level-1 least-squares solution, independent of m', () => {
    const { mu1, shift } = measurePriorShift(ablated('no-descent'), fx, m2, X, eta, sweeps);
    mu1.forEach((mu) => expect(dist(mu, ls)).toBeLessThan(TOL));
    expect(dist(shift, expected)).toBeGreaterThan(1e-3);
  });
});

describe('C4. Higher levels explain what lower levels cannot', () => {
  const fx: Fixture = { W: [W1, W2], lambda: 0, m: [0] };
  const z: Vec = [1];
  const x = matVec(W1, matVec(W2, z));
  const { H } = quadratic(fx, x, 1);
  const muStar = optimum(fx, x, 1);
  const truncated = solve(matAdd(gram(W1), identity(2)), matVec(transpose(W1), x));
  const eta = stepSize(H);
  const sweeps = Math.max(
    sweepsFor(H, eta, norm(muStar.flat()), SWEEP_TOL),
    sweepsFor(matAdd(gram(W1), identity(2)), eta, norm(truncated), SWEEP_TOL),
  );

  it('fixture: F strictly convex with λ = 0; μ* = (W_2 z, z)', () => {
    expect(eigenRange(H).min).toBeGreaterThan(0);
    expect(stateDist(muStar, [matVec(W2, z), z])).toBeLessThan(TOL);
  });

  it.each(subjects)('%s: every level error → 0 and μ_2 → z', (_, factory) => {
    const { errors, mu } = measureExplanation(factory, fx, x, eta, sweeps);
    expect(errors).toHaveLength(fx.W.length);
    errors.forEach((e) => expect(norm(e)).toBeLessThan(ERR_TOL));
    expect(dist(mu[1], z)).toBeLessThan(TOL);
  });

  it('N-truncated: layer 1 → (W_1ᵀW_1 + I)⁻¹W_1ᵀx with input-level error > 0', () => {
    const { errors, mu } = measureExplanation(ablated('truncated'), fx, x, eta, sweeps);
    expect(dist(mu[0], truncated)).toBeLessThan(TOL);
    expect(norm(errors[0])).toBeGreaterThan(1e-3);
    expect(dist(mu[1], z)).toBeGreaterThan(1e-3);
  });

  it('N-no-ascent keeps μ_2 at 0', () => {
    const { mu } = measureExplanation(ablated('no-ascent'), fx, x, eta, sweeps);
    expect(norm(mu[1])).toBe(0);
  });
});

describe('C5. Precision sets the rate of error-driven change', () => {
  const fx: Fixture = { W: [W1], lambda: 0, m: [0, 0] };
  const A = gram(W1);
  const muStar = leastSquares(W1, X);
  const piA = 0.5;
  const piB = 1;
  const eta = 0.5 / (piB * eigenRange(A).max);
  const sweeps = 20;
  const mu0 = zeros(2);

  /** `μ_n = μ* + (I − ηπ W_1ᵀW_1)ⁿ (μ_0 − μ*)`. */
  const groundTruth = (pi: number): Vec[] => {
    const M = matAdd(identity(2), matScale(-eta * pi, A));
    const out: Vec[] = [];
    let e = sub(mu0, muStar);
    for (let n = 0; n <= sweeps; n++, e = matVec(M, e)) out.push(add(muStar, e));
    return out;
  };

  it('fixture: η π_b σ_max ≤ 1, μ_0 ≠ μ* = W_1⁺x', () => {
    expect(eta * piB * eigenRange(A).max).toBeLessThanOrEqual(1);
    expect(stateDist(optimum(fx, X, 1), [muStar])).toBeLessThan(TOL);
    expect(dist(mu0, muStar)).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s: ‖μ_n − μ*‖ is strictly smaller under π_b for every n ≥ 1', (_, factory) => {
    const a = measureTrajectory(factory, fx, X, piA, eta, sweeps);
    const b = measureTrajectory(factory, fx, X, piB, eta, sweeps);
    const truthA = groundTruth(piA);
    const truthB = groundTruth(piB);
    a.forEach((mu, n) => expect(dist(mu, truthA[n])).toBeLessThan(TOL));
    b.forEach((mu, n) => expect(dist(mu, truthB[n])).toBeLessThan(TOL));
    for (let n = 1; n <= sweeps; n++) {
      expect(dist(b[n], muStar)).toBeLessThan(dist(a[n], muStar));
    }
  });

  it.each(subjects)('%s: at π = 0 the state stays at μ_0', (_, factory) => {
    measureTrajectory(factory, fx, X, 0, eta, sweeps).forEach((mu) => expect(dist(mu, mu0)).toBe(0));
  });

  it('N-precision-ignored yields identical trajectories for π_a and π_b', () => {
    const a = measureTrajectory(ablated('precision-ignored'), fx, X, piA, eta, sweeps);
    const b = measureTrajectory(ablated('precision-ignored'), fx, X, piB, eta, sweeps);
    expect(a).toEqual(b);
  });

  it('N-precision-ignored moves the state at π = 0', () => {
    const t = measureTrajectory(ablated('precision-ignored'), fx, X, 0, eta, sweeps);
    expect(dist(t[sweeps], mu0)).toBeGreaterThan(1e-3);
  });
});

describe('C6. Precision sets the balance of prior and evidence', () => {
  const fx: Fixture = { W: [W1], lambda: 1, m: [1, -1] };
  const A = gram(W1);
  const pis = [0.01, 0.1, 1, 10, 100];
  const pinv = leastSquares(W1, X);
  /** `μ*(π) = (π W_1ᵀW_1 + λI)⁻¹ (π W_1ᵀx + λm)`. */
  const closedForm = (pi: number): Vec =>
    solve(
      matAdd(matScale(pi, A), matScale(fx.lambda, identity(2))),
      add(scale(pi, matVec(transpose(W1), X)), scale(fx.lambda, fx.m)),
    );
  const hessian = (pi: number): Mat => quadratic(fx, X, pi).H;
  /** η stable under π and under weight 1, so the null converges too. */
  const plan = (pi: number) => {
    const eta = 1 / Math.max(eigenRange(hessian(pi)).max, eigenRange(hessian(1)).max);
    const sweeps = Math.max(
      sweepsFor(hessian(pi), eta, norm(closedForm(pi)), SWEEP_TOL),
      sweepsFor(hessian(1), eta, norm(closedForm(1)), SWEEP_TOL),
    );
    return { eta, sweeps };
  };
  const measure = (factory: HierarchyFactory): Vec[] =>
    pis.map((pi) => {
      const { eta, sweeps } = plan(pi);
      return converge(factory, fx, X, pi, eta, sweeps).mu[0];
    });
  const inputError = (mu: Vec) => dist(X, matVec(W1, mu));

  it('fixture: x − W_1 m has a component in the range of W_1', () => {
    expect(norm(matVec(transpose(W1), sub(X, matVec(W1, fx.m))))).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s: converged state matches the closed form for each π', (_, factory) => {
    measure(factory).forEach((mu, i) => expect(dist(mu, closedForm(pis[i]))).toBeLessThan(TOL));
  });

  it.each(subjects)(
    '%s: as π grows, input error falls, ‖μ* − m‖ grows, μ* approaches W_1⁺x',
    (_, factory) => {
      const mus = measure(factory);
      for (let i = 1; i < mus.length; i++) {
        expect(inputError(mus[i])).toBeLessThan(inputError(mus[i - 1]));
        expect(dist(mus[i], fx.m)).toBeGreaterThan(dist(mus[i - 1], fx.m));
        expect(dist(mus[i], pinv)).toBeLessThan(dist(mus[i - 1], pinv));
      }
    },
  );

  it('N-precision-ignored converges to the same state for every π', () => {
    const mus = measure(ablated('precision-ignored'));
    mus.forEach((mu) => expect(dist(mu, closedForm(1))).toBeLessThan(TOL));
  });
});

describe('C7. The hierarchy adapts after the input changes', () => {
  const fx: Fixture = { W: [W1, W2], lambda: 1, m: [0] };
  const { H } = quadratic(fx, X, 1);
  const muA = optimum(fx, X, 1);
  const muB = optimum(fx, X2, 1);
  const eta = stepSize(H);
  const sweeps = sweepsFor(H, eta, Math.max(norm(muA.flat()), stateDist(muA, muB)), SWEEP_TOL);
  const expectedFirstError = sub(X2, matVec(W1, muA[0]));

  it('fixture: W_1 μ*_1(x_a) ≠ 0, μ*(x_a) ≠ μ*(x_b)', () => {
    expect(eigenRange(H).min).toBeGreaterThan(0);
    expect(norm(matVec(W1, muA[0]))).toBeGreaterThan(1e-3);
    expect(stateDist(muA, muB)).toBeGreaterThan(1e-3);
  });

  it.each(subjects)(
    '%s: first error on x_b is x_b − W_1 μ*_1(x_a); states then reach μ*(x_b), as a fresh hierarchy does',
    (_, factory) => {
      const r = measureAdaptation(factory, fx, X, X2, eta, sweeps);
      expect(stateDist(r.atSwitch, muA)).toBeLessThan(TOL);
      expect(dist(r.firstInputError, expectedFirstError)).toBeLessThan(ERR_TOL);
      expect(stateDist(r.mu, muB)).toBeLessThan(TOL);
      expect(stateDist(r.mu, r.freshMu)).toBeLessThan(TOL);
    },
  );

  it('N-latched keeps the states at μ*(x_a)', () => {
    const r = measureAdaptation(ablated('latched'), fx, X, X2, eta, sweeps);
    expect(stateDist(r.mu, muA)).toBeLessThan(TOL);
    expect(stateDist(r.mu, muB)).toBeGreaterThan(1e-3);
  });

  it('N-frozen keeps the states at μ_0 and does not reach μ*(x_b)', () => {
    const r = measureAdaptation(ablated('frozen'), fx, X, X2, eta, sweeps);
    expect(norm(r.mu.flat())).toBe(0);
    expect(stateDist(r.mu, muB)).toBeGreaterThan(1e-3);
  });
});
