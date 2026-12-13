/**
 * Thesis tests for docs/adaptive-repertoire.md.
 *
 * Each claim is a measurement over a subject: a repertoire factory with its
 * diversity strategy, regulator and aggregators. The library subject must meet
 * the guarantee against the spec's closed forms; each named null model (a
 * mutant subject) must not. The control subjects pair the cycle of
 * `createRepertoire`'s JSDoc with the spec's components (A4–A6), once per
 * order of A2; they validate fixtures and ground truth.
 *
 * Library configuration:
 * - `hebbianDiversity`: `coactivation` is the spec's `c_i` (A4); rates are
 *   r₊ and r₋, 1 unless a claim sets them, so η comes from `learningRate` (A1).
 * - `createHomeostaticRegulator`: B and w_min.
 *
 * w^0 is each member's contributed weight. Weight vectors list the fixture's
 * members in order; a member without a weight entry counts as 0.
 */
import {
  createHomeostaticRegulator,
  createRepertoire,
  hebbianDiversity,
  majorityCrossCheck,
  weightedAverageCrossCheck,
  type Contribution,
  type CrossCheckAggregator,
  type CrossCheckResult,
  type DiversityStrategy,
  type HomeostaticRegulator,
  type Repertoire,
  type RepertoireConfig,
  type RepertoireMember,
} from './adaptive-repertoire.js';

// ---------------------------------------------------------------- vectors

type Vec = number[];
type Mat = number[][];

const sum = (a: Vec): number => a.reduce((s, v) => s + v, 0);
const dot = (a: Vec, b: Vec): number => a.reduce((s, v, i) => s + v * b[i], 0);
const add = (a: Vec, b: Vec): Vec => a.map((v, i) => v + b[i]);
const sub = (a: Vec, b: Vec): Vec => a.map((v, i) => v - b[i]);
const scale = (c: number, a: Vec): Vec => a.map((v) => c * v);
const norm = (a: Vec): number => Math.sqrt(dot(a, a));
const dist = (a: Vec, b: Vec): number => norm(sub(a, b));
const matVec = (A: Mat, v: Vec): Vec => A.map((row) => dot(row, v));
const normalize = (w: Vec): Vec => scale(1 / sum(w), w);

/** Sylvester construction of the n×n Hadamard matrix, n a power of 2. */
function sylvester(n: number): Mat {
  if (n === 1) return [[1]];
  const H = sylvester(n / 2);
  return [...H.map((r) => [...r, ...r]), ...H.map((r) => [...r, ...scale(-1, r)])];
}

/** `Ĉ_ij = (1/T) Σ_t e_i(t) e_j(t)`. */
const covariance = (errors: Vec[]): Mat =>
  errors.map((ei) => errors.map((ej) => dot(ei, ej) / ei.length));

const binomial = (n: number, k: number): number =>
  k === 0 ? 1 : (binomial(n, k - 1) * (n - k + 1)) / k;

/** Cycles for `‖Δ‖ ← ρ ‖Δ‖` to bring `d0` below `tol`. */
const cyclesFor = (rho: number, d0: number, tol: number): number =>
  Math.max(1, Math.ceil(Math.log(tol / d0) / Math.log(rho)));

const TOL = 1e-9;

// ---------------------------------------------------------------- spec model

/** A6: `ȳ = Σ v_i y_i`. */
const weightedMean = (v: Vec, y: Vec): number => dot(v, y);
/** A6: `Ā = Σ v_i (y_i − ȳ)²`. */
const ambiguity = (v: Vec, y: Vec): number => {
  const mean = weightedMean(v, y);
  return dot(
    v,
    y.map((yi) => (yi - mean) ** 2),
  );
};
/** A6: `V(c) = Σ_{i: y_i = c} v_i`. */
const voteShare = <O>(v: Vec, y: O[], c: O): number =>
  sum(v.filter((_, i) => y[i] === c));

/** A4: the co-activation `c_i` of output `y_i` with input x. */
type Coactivation<O> = (output: O, input: O) => number;

type Label = 'A' | 'B';
const other = (c: Label): Label => (c === 'A' ? 'B' : 'A');

/** Numeric: `c_i = x y_i`. */
const numericHebb: Coactivation<number> = (y, x) => x * y;
/** Categorical: bipolar codes against the input's label. */
const bipolarHebb: Coactivation<Label> = (y, x) => (y === x ? 1 : -1);

/** Input of the Hebbian trajectory fixtures. */
const X = 1;

/** A4: LTP rate r₊ when `c_i > w_i`, LTD rate r₋ otherwise. */
interface Rates {
  potentiation: number;
  depression: number;
}
/** C1–C8. */
const UNIT_RATES: Rates = { potentiation: 1, depression: 1 };

// ---------------------------------------------------------------- subjects

interface Subject {
  createRepertoire: <I, O>(config: RepertoireConfig<I, O>) => Repertoire<I, O>;
  hebbian: <O>(coactivation: Coactivation<O>, rates?: Rates) => DiversityStrategy<O, O>;
  regulator: <O>(budget: number, wMin: number) => HomeostaticRegulator<O>;
  average: () => CrossCheckAggregator<number>;
  majority: <O>() => CrossCheckAggregator<O>;
}

const library: Subject = {
  createRepertoire,
  hebbian: <O>(coactivation: Coactivation<O>, rates = UNIT_RATES) =>
    hebbianDiversity<O>({
      potentiationRate: rates.potentiation,
      depressionRate: rates.depression,
      coactivation,
    }),
  regulator: <O>(budget: number, wMin: number) =>
    createHomeostaticRegulator<O>({ totalWeightBudget: budget, minimumWeight: wMin }),
  average: weightedAverageCrossCheck,
  majority: majorityCrossCheck,
};

const weightsOf = (cs: Contribution<unknown>[]): Vec => cs.map((c) => c.weight);
const contributorCount = (cs: Contribution<unknown>[]): number => cs.filter((c) => c.weight > 0).length;

/** A3 + A6 weighted average. */
const specAverage = (): CrossCheckAggregator<number> => ({
  aggregate(cs) {
    const v = normalize(weightsOf(cs));
    const y = cs.map((c) => c.output);
    return { output: weightedMean(v, y), disagreement: ambiguity(v, y), contributors: contributorCount(cs) };
  },
});

/** A3 + A6 weighted majority vote. */
const specMajority = <O>(): CrossCheckAggregator<O> => ({
  aggregate(cs) {
    const v = normalize(weightsOf(cs));
    const y = cs.map((c) => c.output);
    const output = y.reduce((best, c) => (voteShare(v, y, c) > voteShare(v, y, best) ? c : best));
    return { output, disagreement: 1 - voteShare(v, y, output), contributors: contributorCount(cs) };
  },
});

/** A4: proposes `w + d`, `d_i = r_i (c_i − w_i)`; the repertoire applies η. */
const specHebbian = <O>(coactivation: Coactivation<O>, rates = UNIT_RATES): DiversityStrategy<O, O> => ({
  update: (x, cs) =>
    cs.map((c) => {
      const target = coactivation(c.output, x);
      const r = target > c.weight ? rates.potentiation : rates.depression;
      return { ...c, weight: c.weight + r * (target - c.weight) };
    }),
});

/** A5: set `w_i < w_min` to 0, rescale the rest to `Σ w = B`. */
const specRegulator = <O>(budget: number, wMin: number): HomeostaticRegulator<O> => ({
  regulate(cs) {
    const pruned = cs.map((c) => ({ ...c, weight: c.weight < wMin ? 0 : c.weight }));
    const total = sum(weightsOf(pruned));
    return pruned.map((c) => ({ ...c, weight: (budget * c.weight) / total }));
  },
});

type Ablation = 'none' | 'frozen' | 'reset' | 'rate-ignored' | 'no-floor';
/** A2: whether the aggregator sees the weights before or after revision. */
type Order = 'before' | 'after';

/** The cycle of `createRepertoire`'s JSDoc with one step ablated. */
function cycleOf(ablation: Ablation, order: Order): Subject['createRepertoire'] {
  return <I, O>(config: RepertoireConfig<I, O>): Repertoire<I, O> => {
    const members = [...config.members];
    const weights = new Map<string, number>();
    const initial = new Map<string, number>();
    let learningRate = 1;

    const crossCheck = (input: I): CrossCheckResult<O> => {
      const collected = members.map((m) => {
        const c = m.contribute(input);
        if (!initial.has(m.id)) initial.set(m.id, c.weight);
        // N-reset: every cycle starts from w^0.
        const w = ablation === 'reset' ? initial.get(m.id) : weights.get(m.id);
        return { ...c, weight: w ?? c.weight };
      });
      let revised = collected;
      // N-frozen: no revision.
      if (ablation !== 'frozen') {
        if (config.diversity) {
          const proposed = new Map(config.diversity.update(input, collected).map((c) => [c.memberId, c.weight]));
          // N-rate-ignored: the default rate, whatever was set.
          const rate = ablation === 'rate-ignored' ? 1 : learningRate;
          // `w ← max(0, w + η d)`; N-no-floor: `w ← w + η d`.
          const floor = ablation === 'no-floor' ? -Infinity : 0;
          revised = collected.map((c) => ({
            ...c,
            weight: Math.max(floor, c.weight + rate * ((proposed.get(c.memberId) ?? c.weight) - c.weight)),
          }));
        }
        if (config.regulator) revised = config.regulator.regulate(revised);
      }
      revised.forEach((c) => weights.set(c.memberId, c.weight));
      return config.aggregator.aggregate(order === 'before' ? collected : revised);
    };

    return {
      members,
      weights,
      get learningRate() {
        return learningRate;
      },
      setLearningRate: (lr) => {
        learningRate = lr;
      },
      crossCheck,
    };
  };
}

const control = (order: Order): Subject => ({
  createRepertoire: cycleOf('none', order),
  hebbian: specHebbian,
  regulator: specRegulator,
  average: specAverage,
  majority: specMajority,
});

const subjects: [string, Subject][] = [
  ['library', library],
  ['control (aggregate before revision)', control('before')],
  ['control (aggregate after revision)', control('after')],
];

const mutant = (patch: Partial<Subject>): Subject => ({ ...control('before'), ...patch });

/** N-select: the highest-weight member's output. */
const selecting = <O>(agg: CrossCheckAggregator<O>): CrossCheckAggregator<O> => ({
  aggregate(cs) {
    const top = cs.reduce((best, c) => (c.weight > best.weight ? c : best));
    return { ...agg.aggregate(cs), output: top.output };
  },
});

/** N-unweighted: `v_i = 1/N`. */
const unweighting = <O>(agg: CrossCheckAggregator<O>): CrossCheckAggregator<O> => ({
  aggregate: (cs) => agg.aggregate(cs.map((c) => ({ ...c, weight: 1 }))),
});

const nulls = {
  frozen: mutant({ createRepertoire: cycleOf('frozen', 'before') }),
  reset: mutant({ createRepertoire: cycleOf('reset', 'before') }),
  rateIgnored: mutant({ createRepertoire: cycleOf('rate-ignored', 'before') }),
  noFloor: mutant({ createRepertoire: cycleOf('no-floor', 'before') }),
  /** r₊ in both directions. */
  singleRate: mutant({
    hebbian: <O>(coactivation: Coactivation<O>, rates = UNIT_RATES) =>
      specHebbian(coactivation, { potentiation: rates.potentiation, depression: rates.potentiation }),
  }),
  regulatorAbsent: mutant({
    regulator: <O>(): HomeostaticRegulator<O> => ({ regulate: (cs) => cs }),
  }),
  /** Rescales, never prunes (`w_min = 0`). */
  noPrune: mutant({ regulator: <O>(budget: number) => specRegulator<O>(budget, 0) }),
  /** Rescales, then prunes. */
  pruneAfterRescale: mutant({
    regulator: <O>(budget: number, wMin: number): HomeostaticRegulator<O> => ({
      regulate: (cs) =>
        specRegulator<O>(budget, 0)
          .regulate(cs)
          .map((c) => ({ ...c, weight: c.weight < wMin ? 0 : c.weight })),
    }),
  }),
  /** The whole budget to the highest-weight member. */
  winnerTakeAll: mutant({
    regulator: <O>(budget: number): HomeostaticRegulator<O> => ({
      regulate(cs) {
        const top = cs.reduce((best, c) => (c.weight > best.weight ? c : best));
        return cs.map((c) => ({ ...c, weight: c === top ? budget : 0 }));
      },
    }),
  }),
  select: mutant({
    average: () => selecting(specAverage()),
    majority: <O>() => selecting(specMajority<O>()),
  }),
  unweighted: mutant({
    average: () => unweighting(specAverage()),
    majority: <O>() => unweighting(specMajority<O>()),
  }),
};

// ---------------------------------------------------------------- members

interface MemberSpec<I, O> {
  id: string;
  weight: number;
  respond: (x: I) => O;
}

/** Members plus the output each returned in the current cycle. */
interface Population<I, O> {
  members: RepertoireMember<I, O>[];
  outputs: Map<string, O>;
}

function populate<I, O>(specs: MemberSpec<I, O>[]): Population<I, O> {
  const outputs = new Map<string, O>();
  const members = specs.map(({ id, weight, respond }) => ({
    id,
    contribute: (x: I): Contribution<O> => {
      const output = respond(x);
      outputs.set(id, output);
      return { output, weight, memberId: id };
    },
  }));
  return { members, outputs };
}

const idsFor = (n: number): string[] => Array.from({ length: n }, (_, i) => `m${i + 1}`);

/** Observables of one cycle (spec, Structure). */
interface Cycle<O> {
  outputs: Map<string, O>;
  result: CrossCheckResult<O>;
  weights: Map<string, number>;
}

function step<I, O>(rep: Repertoire<I, O>, pop: Population<I, O>, x: I): Cycle<O> {
  pop.outputs.clear();
  const result = rep.crossCheck(x);
  return {
    outputs: new Map(pop.outputs),
    result,
    weights: new Map(rep.weights),
  };
}

const weightVec = (c: Cycle<unknown>, ids: string[]): Vec => ids.map((id) => c.weights.get(id) ?? 0);

/** A repertoire with no strategy or regulator at η = 0. */
function fixed<I, O>(subject: Subject, pop: Population<I, O>, aggregator: CrossCheckAggregator<O>) {
  const rep = subject.createRepertoire({ members: pop.members, aggregator });
  rep.setLearningRate(0);
  return rep;
}

// ---------------------------------------------------------------- measurements

/** C1: mean combined and member errors over `x_t = t`, `y_i(x_t) = x_t + e_i(t)`. */
function measureAveraging(subject: Subject, errors: Vec[], w0: Vec) {
  const ids = idsFor(errors.length);
  const xs = errors[0].map((_, t) => t);
  const pop = populate(ids.map((id, i) => ({ id, weight: w0[i], respond: (x: number) => x + errors[i][x] })));
  const rep = fixed(subject, pop, subject.average());
  const cycles = xs.map((x) => step(rep, pop, x));
  const T = xs.length;
  const combined = sum(cycles.map((c, t) => (c.result.output - xs[t]) ** 2)) / T;
  const members = ids.map((id) => sum(cycles.map((c, t) => ((c.outputs.get(id) ?? NaN) - xs[t]) ** 2)) / T);
  const v = normalize(weightVec(cycles[T - 1], ids));
  return { combined, members, v };
}

/** C2: per input, `(ȳ − x)²`, `Ē` from the repertoire's weights, and the reported `Ā`. */
function measureDecomposition(subject: Subject, specs: MemberSpec<number, number>[], xs: Vec) {
  const ids = specs.map((s) => s.id);
  const pop = populate(specs);
  const rep = fixed(subject, pop, subject.average());
  return xs.map((x) => {
    const c = step(rep, pop, x);
    const v = normalize(weightVec(c, ids));
    const memberErrors = ids.map((id) => ((c.outputs.get(id) ?? NaN) - x) ** 2);
    return {
      combinedError: (c.result.output - x) ** 2,
      meanMemberError: dot(v, memberErrors),
      disagreement: c.result.disagreement,
    };
  });
}

/** C3 (a): one vote with fixed outputs. */
function measureVote(subject: Subject, w0: Vec, outputs: Label[]): CrossCheckResult<Label> {
  const pop = populate(idsFor(w0.length).map((id, i) => ({ id, weight: w0[i], respond: () => outputs[i] })));
  return fixed(subject, pop, subject.majority<Label>()).crossCheck('A');
}

type Patterns = [boolean[], number][];

/** All `2^N` independent correctness patterns, each with its probability. */
const independentPatterns = (N: number, p: number): Patterns =>
  Array.from({ length: 2 ** N }, (_, bits) => {
    const pattern = Array.from({ length: N }, (_, i) => ((bits >> i) & 1) === 1);
    const k = pattern.filter(Boolean).length;
    return [pattern, p ** k * (1 - p) ** (N - k)];
  });

/** N-correlated: all members right or all wrong together. */
const correlatedPatterns = (N: number, p: number): Patterns => [
  [Array.from({ length: N }, () => true), p],
  [Array.from({ length: N }, () => false), 1 - p],
];

/** C3 (b): probability that the combined output is correct, under uniform weights. */
function measureVoteAccuracy(subject: Subject, patterns: Patterns): number {
  const label: Label = 'A';
  return sum(
    patterns.map(([pattern, prob]) => {
      const N = pattern.length;
      const pop = populate(
        idsFor(N).map((id, i) => ({
          id,
          weight: 1 / N,
          respond: (x: Label) => (pattern[i] ? x : other(x)),
        })),
      );
      return fixed(subject, pop, subject.majority<Label>()).crossCheck(label).output === label ? prob : 0;
    }),
  );
}

/** Numeric members `y_i = a_i x` with Hebbian strategy and regulator. */
interface HebbianFixture {
  a: Vec;
  w0: Vec;
  budget: number;
  wMin: number;
}

/**
 * C4–C8: `[w^0, w^1, …]`; `rates[n]` is η for cycle n + 1. Without budget and
 * w_min, no regulator.
 */
function measureTrajectory(
  subject: Subject,
  fx: Pick<HebbianFixture, 'a' | 'w0'> & Partial<HebbianFixture>,
  rates: Vec,
) {
  const ids = idsFor(fx.a.length);
  const pop = populate(ids.map((id, i) => ({ id, weight: fx.w0[i], respond: (x: number) => fx.a[i] * x })));
  const rep = subject.createRepertoire({
    members: pop.members,
    aggregator: subject.average(),
    diversity: subject.hebbian(numericHebb),
    regulator:
      fx.budget === undefined || fx.wMin === undefined ? undefined : subject.regulator<number>(fx.budget, fx.wMin),
  });
  const cycles = rates.map((eta) => {
    rep.setLearningRate(eta);
    return step(rep, pop, X);
  });
  return { w: [fx.w0, ...cycles.map((c) => weightVec(c, ids))], cycles };
}

/** C6 member set: constant co-activations `c_i` (A4) through the given members. */
interface PruningFixture<O> {
  specs: MemberSpec<O, O>[];
  inputs: O[];
  hebb: Coactivation<O>;
  aggregator: (s: Subject) => CrossCheckAggregator<O>;
  /** Combined error at the target (A6 scale): `|ȳ − x|`, or 0/1 for a label. */
  miss: (output: O, x: O) => number;
}

/** C6: observables after each cycle. */
function measurePruning<O>(subject: Subject, fx: PruningFixture<O>, budget: number, wMin: number, eta: number) {
  const pop = populate(fx.specs);
  const rep = subject.createRepertoire({
    members: pop.members,
    aggregator: fx.aggregator(subject),
    diversity: subject.hebbian(fx.hebb),
    regulator: subject.regulator<O>(budget, wMin),
  });
  rep.setLearningRate(eta);
  return fx.inputs.map((x) => step(rep, pop, x));
}

// ---------------------------------------------------------------- claims

describe('C1. Averaging cancels uncorrelated errors', () => {
  const sigma = 0.5;
  const H = sylvester(8);
  const errors = H.slice(1, 5).map((h) => scale(sigma, h));
  const shared = errors.map(() => errors[0]);
  const N = errors.length;
  const C = covariance(errors);
  const uniform = errors.map(() => 1 / N);
  const graded = normalize(errors.map((_, i) => N - i));

  it('fixture: Ĉ = σ² I, rows distinct and non-constant', () => {
    C.forEach((row, i) => row.forEach((c, j) => expect(c).toBe(i === j ? sigma ** 2 : 0)));
    errors.forEach((e) => expect(new Set(e).size).toBe(2));
  });

  it.each(subjects)('%s: combined error = vᵀĈv = σ² Σ v_i² under uniform and graded weights', (_, subject) => {
    for (const w0 of [uniform, graded]) {
      const { combined, members, v } = measureAveraging(subject, errors, w0);
      expect(dist(v, w0)).toBeLessThan(TOL);
      expect(Math.abs(combined - dot(v, matVec(C, v)))).toBeLessThan(TOL);
      expect(Math.abs(combined - sigma ** 2 * dot(v, v))).toBeLessThan(TOL);
      members.forEach((m) => expect(Math.abs(m - sigma ** 2)).toBeLessThan(TOL));
    }
  });

  it.each(subjects)('%s: uniform weights give σ²/N, below every member error', (_, subject) => {
    const { combined, members } = measureAveraging(subject, errors, uniform);
    expect(Math.abs(combined - sigma ** 2 / N)).toBeLessThan(TOL);
    members.forEach((m) => expect(combined).toBeLessThan(m));
  });

  it.each(subjects)('%s under N-correlated: combined error σ²', (_, subject) => {
    const { combined } = measureAveraging(subject, shared, uniform);
    expect(Math.abs(combined - sigma ** 2)).toBeLessThan(TOL);
  });

  it('N-select gives σ²', () => {
    const { combined } = measureAveraging(nulls.select, errors, uniform);
    expect(Math.abs(combined - sigma ** 2)).toBeLessThan(TOL);
  });
});

describe('C2. Disagreement equals the cancelled error', () => {
  const a = [1, 2, -0.5];
  const e = [0.3, -0.2, 0.1];
  const w0 = [3, 2, 1];
  const xs = [-1, 0.5, 2];
  const specs = (): MemberSpec<number, number>[] =>
    idsFor(a.length).map((id, i) => ({ id, weight: w0[i], respond: (x: number) => a[i] * x + e[i] }));
  const gap = (r: ReturnType<typeof measureDecomposition>[number]) =>
    Math.abs(r.combinedError - (r.meanMemberError - r.disagreement));

  it('fixture: non-uniform weights; members disagree on every input', () => {
    expect(new Set(w0).size).toBe(w0.length);
    xs.forEach((x) => expect(ambiguity(normalize(w0), a.map((ai, i) => ai * x + e[i]))).toBeGreaterThan(1e-3));
  });

  it.each(subjects)('%s: (ȳ − x)² = Ē − Ā for every input', (_, subject) => {
    measureDecomposition(subject, specs(), xs).forEach((r) => expect(gap(r)).toBeLessThan(TOL));
  });

  it('N-select breaks the identity on every input', () => {
    measureDecomposition(nulls.select, specs(), xs).forEach((r) => expect(gap(r)).toBeGreaterThan(1e-3));
  });

  it('N-unweighted breaks the identity on every input', () => {
    measureDecomposition(nulls.unweighted, specs(), xs).forEach((r) => expect(gap(r)).toBeGreaterThan(1e-3));
  });
});

describe('C3. The weighted vote follows the weighted majority and amplifies competence', () => {
  const w0 = [0.6, 0.2, 0.2];
  const v = normalize(w0);
  const outputPatterns: Label[][] = independentPatterns(3, 0.5).map(([bits]) => bits.map((b) => (b ? 'A' : 'B')));
  const majorityOf = (y: Label[]): Label => (voteShare(v, y, 'A') > voteShare(v, y, 'B') ? 'A' : 'B');
  const p = 0.7;
  const Ns = [1, 3, 5, 7, 9];
  /** `P_N = Σ_{k > N/2} C(N, k) p^k (1 − p)^{N−k}`. */
  const condorcet = (N: number): number =>
    sum(Array.from({ length: N + 1 }, (_, k) => (k > N / 2 ? binomial(N, k) * p ** k * (1 - p) ** (N - k) : 0)));

  it('fixture: no ties; (A, B, B) under (0.6, 0.2, 0.2) is A with disagreement 0.4', () => {
    outputPatterns.forEach((y) => expect(voteShare(v, y, 'A')).not.toBeCloseTo(voteShare(v, y, 'B'), 9));
    expect(majorityOf(['A', 'B', 'B'])).toBe('A');
    expect(1 - voteShare(v, ['A', 'B', 'B'], 'A')).toBeCloseTo(0.4, 12);
  });

  it('fixture: P_1 = p; P_N > p and increasing over odd N ≥ 3', () => {
    expect(condorcet(1)).toBeCloseTo(p, 12);
    for (let i = 1; i < Ns.length; i++) {
      expect(condorcet(Ns[i])).toBeGreaterThan(p);
      expect(condorcet(Ns[i])).toBeGreaterThan(condorcet(Ns[i - 1]));
    }
  });

  it.each(subjects)('%s (a): combined = label with the largest weight share; disagreement = share outside it', (_, subject) => {
    outputPatterns.forEach((y) => {
      const r = measureVote(subject, w0, y);
      const c = majorityOf(y);
      expect(r.output).toBe(c);
      expect(Math.abs(r.disagreement - (1 - voteShare(v, y, c)))).toBeLessThan(TOL);
    });
  });

  it('N-unweighted fails (a) on (A, B, B)', () => {
    const r = measureVote(nulls.unweighted, w0, ['A', 'B', 'B']);
    expect(r.output).toBe('B');
    expect(Math.abs(r.disagreement - (1 - voteShare(v, ['A', 'B', 'B'], 'A')))).toBeGreaterThan(1e-3);
  });

  it.each(subjects)('%s (b): accuracy over all 2^N patterns equals P_N', (_, subject) => {
    Ns.forEach((N) => expect(Math.abs(measureVoteAccuracy(subject, independentPatterns(N, p)) - condorcet(N))).toBeLessThan(TOL));
  });

  it('N-select gives accuracy p for every N', () => {
    Ns.forEach((N) => expect(Math.abs(measureVoteAccuracy(nulls.select, independentPatterns(N, p)) - p)).toBeLessThan(TOL));
  });

  it.each(subjects)('%s under N-correlated: accuracy p for every N', (_, subject) => {
    Ns.forEach((N) => expect(Math.abs(measureVoteAccuracy(subject, correlatedPatterns(N, p)) - p)).toBeLessThan(TOL));
  });
});

/** `w^n = a + (1 − k)^n (w^0 − a)` for n = 0..cycles (Σa = B). */
const persistTruth = (fx: HebbianFixture, k: number, cycles: number): Vec[] =>
  Array.from({ length: cycles + 1 }, (_, n) => add(fx.a, scale((1 - k) ** n, sub(fx.w0, fx.a))));

const C4_FIXTURE: HebbianFixture = { a: [1, 0.6, 0.4], w0: [0.4, 1, 0.6], budget: 2, wMin: 0.05 };

const premiseC4 = (fx: HebbianFixture, k: number) => {
  expect(X).toBe(1);
  fx.a.forEach((ai) => expect(ai).toBeGreaterThan(fx.wMin));
  fx.w0.forEach((wi) => expect(wi).toBeGreaterThan(fx.wMin));
  expect(Math.abs(sum(fx.a) - fx.budget)).toBeLessThan(TOL);
  expect(Math.abs(sum(fx.w0) - fx.budget)).toBeLessThan(TOL);
  expect(dist(fx.w0, fx.a)).toBeGreaterThan(1e-3);
  expect(k).toBeGreaterThan(0);
  expect(k).toBeLessThan(1);
};

describe('C4. Weights persist and compound across cycles', () => {
  const fx = C4_FIXTURE;
  const eta = 0.3;
  const k = eta;
  const cycles = 20;
  const truth = persistTruth(fx, k, cycles);
  const rates = Array.from({ length: cycles }, () => eta);

  it('fixture: C4 premise', () => premiseC4(fx, k));

  it.each(subjects)('%s: w^n = a + (1 − k)^n (w^0 − a); ‖w^n − a‖ strictly decreases', (_, subject) => {
    const { w } = measureTrajectory(subject, fx, rates);
    w.forEach((wn, n) => expect(dist(wn, truth[n])).toBeLessThan(TOL));
    for (let n = 1; n <= cycles; n++) expect(dist(w[n], fx.a)).toBeLessThan(dist(w[n - 1], fx.a));
  });

  it('N-reset keeps w^n = w^1 for every n', () => {
    const { w } = measureTrajectory(nulls.reset, fx, rates);
    expect(dist(w[1], truth[1])).toBeLessThan(TOL);
    w.slice(1).forEach((wn) => expect(dist(wn, w[1])).toBeLessThan(TOL));
    expect(dist(w[cycles], truth[cycles])).toBeGreaterThan(1e-3);
  });

  it('N-frozen keeps w^0', () => {
    const { w } = measureTrajectory(nulls.frozen, fx, rates);
    w.forEach((wn) => expect(dist(wn, fx.w0)).toBe(0));
  });
});

describe('C5. The learning rate scales the revision', () => {
  const fx = C4_FIXTURE;
  const etaA = 0.2;
  const etaB = 0.5;
  const etas = [0, 0.1, etaA, 0.4, etaB, 0.9];
  const cycles = 20;
  const n = 3;
  const m = cycles - n;
  const constant = (eta: number): Vec => Array.from({ length: cycles }, () => eta);
  const switched = [...constant(etaA).slice(0, n), ...constant(etaB).slice(0, m)];
  /** `w^{n+j} = a + (1 − η_b)^j (1 − η_a)^n (w^0 − a)`. */
  const switchTruth = Array.from({ length: m + 1 }, (_, j) =>
    add(fx.a, scale((1 - etaB) ** j * (1 - etaA) ** n, sub(fx.w0, fx.a))),
  );

  it('fixture: C4 premise for η_a and η_b; 0 < η_a < η_b < 1', () => {
    premiseC4(fx, etaA);
    premiseC4(fx, etaB);
    expect(etaB).toBeGreaterThan(etaA);
  });

  it.each(subjects)('%s: at η = 0 the weights stay at w^0', (_, subject) => {
    measureTrajectory(subject, fx, constant(0)).w.forEach((wn) => expect(dist(wn, fx.w0)).toBeLessThan(TOL));
  });

  it.each(subjects)('%s: w^1 − w^0 = η (a − w^0)', (_, subject) => {
    etas.forEach((eta) => {
      const { w } = measureTrajectory(subject, fx, [eta]);
      expect(dist(sub(w[1], w[0]), scale(eta, sub(fx.a, fx.w0)))).toBeLessThan(TOL);
    });
  });

  it.each(subjects)('%s: ‖w^n − a‖ is strictly smaller under η_b for every n ≥ 1', (_, subject) => {
    const a = measureTrajectory(subject, fx, constant(etaA)).w;
    const b = measureTrajectory(subject, fx, constant(etaB)).w;
    const truthA = persistTruth(fx, etaA, cycles);
    const truthB = persistTruth(fx, etaB, cycles);
    a.forEach((wn, i) => expect(dist(wn, truthA[i])).toBeLessThan(TOL));
    b.forEach((wn, i) => expect(dist(wn, truthB[i])).toBeLessThan(TOL));
    for (let i = 1; i <= cycles; i++) expect(dist(b[i], fx.a)).toBeLessThan(dist(a[i], fx.a));
  });

  it.each(subjects)('%s: switching η_a → η_b after n cycles follows the product of rates', (_, subject) => {
    const { w } = measureTrajectory(subject, fx, switched);
    switchTruth.forEach((t, j) => expect(dist(w[n + j], t)).toBeLessThan(TOL));
  });

  it('N-rate-ignored yields identical trajectories for η_a and η_b', () => {
    const a = measureTrajectory(nulls.rateIgnored, fx, constant(etaA)).w;
    const b = measureTrajectory(nulls.rateIgnored, fx, constant(etaB)).w;
    expect(a).toEqual(b);
  });

  it('N-rate-ignored moves the weights at η = 0', () => {
    const { w } = measureTrajectory(nulls.rateIgnored, fx, constant(0));
    expect(dist(w[1], fx.w0)).toBeGreaterThan(1e-3);
  });

  it('N-rate-ignored ignores the switch', () => {
    const plain = measureTrajectory(nulls.rateIgnored, fx, constant(etaA)).w;
    expect(measureTrajectory(nulls.rateIgnored, fx, switched).w).toEqual(plain);
  });
});

describe('C6. Hebbian revision differentiates members and prunes non-co-activating ones', () => {
  const budget = 1;
  const w0 = [1 / 3, 1 / 3, 1 / 3];
  const wMin = 0.05;
  const k = 1 / 2;
  const eta = k;
  const ids = idsFor(3);
  const signs = [1, 1, -1];
  /** N-regulator-absent: `w^n = max(0, a) + (1 − k)^n (w^0 − a)` on the co-activating members. */
  const unregulated = signs.map((s) => Math.max(0, s));
  const cycles = cyclesFor(1 - k, dist(w0, unregulated), TOL / 10);

  const numeric = (): PruningFixture<number> => ({
    specs: ids.map((id, i) => ({ id, weight: w0[i], respond: (x: number) => signs[i] * x })),
    inputs: Array.from({ length: cycles }, () => X),
    hebb: numericHebb,
    aggregator: (s) => s.average(),
    miss: (y, x) => Math.abs(y - x),
  });
  const categorical = (): PruningFixture<Label> => ({
    specs: ids.map((id, i) => ({ id, weight: w0[i], respond: (x: Label) => (signs[i] > 0 ? x : other(x)) })),
    inputs: Array.from({ length: cycles }, (_, t): Label => (t % 2 === 0 ? 'A' : 'B')),
    hebb: bipolarHebb,
    aggregator: (s) => s.majority<Label>(),
    miss: (y, x) => (y === x ? 0 : 1),
  });
  const fixtures = [
    ['numeric', numeric],
    ['categorical', categorical],
  ] as const;

  /** Co-activations `c_i` on each input (A4). */
  const coactivations = <O>(fx: PruningFixture<O>): Vec[] =>
    fx.inputs.map((x) => fx.specs.map((s) => fx.hebb(s.respond(x), x)));
  const stepped = add(scale(1 - k, w0), scale(k, signs));
  const floored = stepped.map((w) => Math.max(0, w));
  const pruned = floored.map((w) => (w < wMin ? 0 : w));
  const expected = scale(budget, normalize(pruned));
  const v0 = normalize(w0);

  it('fixture: c = (1, 1, −1) for both; step (2/3, 2/3, −1/3) floors to (2/3, 2/3, 0); prune and rescale to (1/2, 1/2, 0)', () => {
    [...coactivations(numeric()), ...coactivations(categorical())].forEach((c) => expect(c).toEqual(signs));
    expect(dist(stepped, [2 / 3, 2 / 3, -1 / 3])).toBeLessThan(TOL);
    expect(dist(floored, [2 / 3, 2 / 3, 0])).toBeLessThan(TOL);
    expect(dist(expected, [1 / 2, 1 / 2, 0])).toBeLessThan(TOL);
    expect(unregulated).toEqual([1, 1, 0]);
  });

  it('fixture: at w^0, ȳ = x/3 with Ā = 8/9; vote disagreement 1/3', () => {
    const y = signs.map((s) => s * X);
    expect(weightedMean(v0, y)).toBeCloseTo(X / 3, 12);
    expect(ambiguity(v0, y)).toBeCloseTo(8 / 9, 12);
    expect(1 - voteShare(v0, signs, 1)).toBeCloseTo(1 / 3, 12);
  });

  describe.each(fixtures)('%s', (_, make) => {
    it.each(subjects)('%s: after cycle 1 m3 holds weight 0 and the others (1/2, 1/2); they stay', (__, subject) => {
      const run = measurePruning<unknown>(subject, make() as PruningFixture<unknown>, budget, wMin, eta);
      run.forEach((c) => {
        expect(c.weights.get('m3')).toBe(0);
        expect(dist(weightVec(c, ids), expected)).toBeLessThan(TOL);
      });
    });

    it.each(subjects)('%s: from cycle 2 the combined output is the target with disagreement 0', (__, subject) => {
      const fx = make() as PruningFixture<unknown>;
      const run = measurePruning<unknown>(subject, fx, budget, wMin, eta);
      run.slice(1).forEach((c, t) => {
        expect(fx.miss(c.result.output, fx.inputs[t + 1])).toBeLessThan(TOL);
        expect(Math.abs(c.result.disagreement)).toBeLessThan(TOL);
      });
    });

    it('N-regulator-absent gives (2/3, 2/3, 0) after cycle 1 and converges to (1, 1, 0), off the budget', () => {
      const run = measurePruning<unknown>(nulls.regulatorAbsent, make() as PruningFixture<unknown>, budget, wMin, eta);
      const last = weightVec(run[run.length - 1], ids);
      expect(dist(weightVec(run[0], ids), floored)).toBeLessThan(TOL);
      expect(dist(last, unregulated)).toBeLessThan(TOL);
      expect(Math.abs(sum(last) - budget)).toBeGreaterThan(1e-3);
    });
  });

  it('N-frozen keeps m3 at 1/3: weighted average ȳ = x/3, Ā = 8/9', () => {
    const run = measurePruning(nulls.frozen, numeric(), budget, wMin, eta);
    const y = signs.map((s) => s * X);
    run.forEach((c) => {
      expect(c.weights.get('m3')).toBe(w0[2]);
      expect(Math.abs(c.result.output - weightedMean(v0, y))).toBeLessThan(TOL);
      expect(Math.abs(c.result.disagreement - ambiguity(v0, y))).toBeLessThan(TOL);
    });
  });

  it('N-frozen keeps m3 at 1/3: vote disagreement 1/3', () => {
    const run = measurePruning(nulls.frozen, categorical(), budget, wMin, eta);
    run.forEach((c) => {
      expect(c.weights.get('m3')).toBe(w0[2]);
      expect(Math.abs(c.result.disagreement - (1 - voteShare(v0, signs, 1)))).toBeLessThan(TOL);
    });
  });
});

describe('C6b. Pruning cuts members the revision only decays', () => {
  const fx: HebbianFixture = { a: [1, 1, 0], w0: [1 / 3, 1 / 3, 1 / 3], budget: 1, wMin: 0.05 };
  const k = 1 / 2;
  const sa = sum(fx.a);
  const wStar = scale(fx.budget / sa, fx.a);
  const rho = ((1 - k) * fx.budget) / ((1 - k) * fx.budget + k * sa);
  /** Hebbian trajectory `w* + ρ^n (w^0 − w*)`. */
  const trajectory = (n: number): Vec => add(wStar, scale(rho ** n, sub(fx.w0, wStar)));
  /** Member 3's revised weight in cycle n: `(1 − k) w_3^{n−1} + k a_3`. */
  const revised = (n: number): number => (1 - k) * trajectory(n - 1)[2] + k * fx.a[2];
  /** First cycle whose revised weight falls below w_min. */
  const firstBelow = (weight: (n: number) => number): number => {
    let n = 1;
    while (weight(n) >= fx.wMin) n++;
    return n;
  };
  const np = firstBelow(revised);
  const cycles = 4 * np;
  const rates = Array.from({ length: cycles }, () => k);
  const expected = Array.from({ length: cycles + 1 }, (_, n) => (n < np ? trajectory(n) : wStar));

  it('fixture: w* = (1/2, 1/2, 0), ρ = 1/3; revised w_3 = 1/6, 1/18, 1/54; n_p = 3', () => {
    expect(dist(wStar, [1 / 2, 1 / 2, 0])).toBeLessThan(TOL);
    expect(rho).toBeCloseTo(1 / 3, 12);
    [1 / 6, 1 / 18, 1 / 54].forEach((w, i) => expect(revised(i + 1)).toBeCloseTo(w, 12));
    expect(np).toBe(3);
    fx.a.slice(0, 2).forEach((ai) => expect(ai).toBeGreaterThan(fx.wMin));
  });

  it.each(subjects)('%s: w_3 follows the trajectory until n_p, then 0 with (1/2, 1/2); Σ w = B every cycle', (_, subject) => {
    const { w } = measureTrajectory(subject, fx, rates);
    w.forEach((wn, n) => {
      expect(dist(wn, expected[n])).toBeLessThan(TOL);
      expect(Math.abs(sum(wn) - fx.budget)).toBeLessThan(TOL);
    });
    w.slice(np).forEach((wn) => expect(wn[2]).toBe(0));
  });

  it('N-no-prune keeps w_3^n = ρ^n / 3 > 0 for every n', () => {
    const { w } = measureTrajectory(nulls.noPrune, fx, rates);
    w.forEach((wn, n) => {
      expect(Math.abs(wn[2] - rho ** n * fx.w0[2])).toBeLessThan(TOL);
      expect(wn[2]).toBeGreaterThan(0);
    });
  });

  it('N-prune-after-rescale leaves Σ w below B in the cycle it prunes', () => {
    // It compares the rescaled weight `ρ^n / 3` with w_min.
    const nr = firstBelow((n) => trajectory(n)[2]);
    const { w } = measureTrajectory(nulls.pruneAfterRescale, fx, rates);
    expect(w[nr][2]).toBe(0);
    expect(Math.abs(sum(w[nr]) - (fx.budget - trajectory(nr)[2]))).toBeLessThan(TOL);
    expect(fx.budget - sum(w[nr])).toBeGreaterThan(1e-3);
  });
});

describe('C7. The regulator holds the budget and keeps the repertoire plural', () => {
  const fx: HebbianFixture = { a: [2, 1, 1], w0: [1 / 3, 1 / 3, 1 / 3], budget: 1, wMin: 0.05 };
  const k = 1 / 2;
  const eta = k;
  const sa = sum(fx.a);
  const wStar = scale(fx.budget / sa, fx.a);
  const rho = ((1 - k) * fx.budget) / ((1 - k) * fx.budget + k * sa);
  const cycles = Math.max(
    cyclesFor(rho, dist(fx.w0, wStar), TOL / 10),
    cyclesFor(1 - k, dist(fx.w0, fx.a), TOL / 10),
  );
  const rates = Array.from({ length: cycles }, () => eta);
  /** `w^n = w* + ρ^n (w^0 − w*)`. */
  const truth = Array.from({ length: cycles + 1 }, (_, n) => add(wStar, scale(rho ** n, sub(fx.w0, wStar))));

  it('fixture: a_i > 0, Σa ≠ B; w* = (1/2, 1/4, 1/4), ρ = 1/5', () => {
    fx.a.forEach((ai) => expect(ai).toBeGreaterThan(0));
    expect(sa).not.toBe(fx.budget);
    expect(dist(wStar, [1 / 2, 1 / 4, 1 / 4])).toBeLessThan(TOL);
    expect(rho).toBeCloseTo(1 / 5, 12);
  });

  it.each(subjects)('%s: Σ w = B after every cycle; w^n = w* + ρ^n (w^0 − w*)', (_, subject) => {
    const { w } = measureTrajectory(subject, fx, rates);
    w.forEach((wn, n) => expect(dist(wn, truth[n])).toBeLessThan(TOL));
    w.forEach((wn) => expect(Math.abs(sum(wn) - fx.budget)).toBeLessThan(TOL));
  });

  it.each(subjects)('%s: every member keeps a non-zero weight proportional to its gain', (_, subject) => {
    const { w } = measureTrajectory(subject, fx, rates);
    w.forEach((wn) => wn.forEach((wi) => expect(wi).toBeGreaterThan(0)));
    const last = w[cycles];
    last.forEach((wi, i) => expect(Math.abs(wi / fx.a[i] - fx.budget / sa)).toBeLessThan(TOL));
  });

  it('N-regulator-absent converges to a, total weight Σa', () => {
    const { w } = measureTrajectory(nulls.regulatorAbsent, fx, rates);
    expect(dist(w[cycles], fx.a)).toBeLessThan(TOL);
    expect(Math.abs(sum(w[cycles]) - sa)).toBeLessThan(TOL);
  });

  it('N-winner-take-all reaches (B, 0, 0)', () => {
    const { w } = measureTrajectory(nulls.winnerTakeAll, fx, rates);
    expect(dist(w[cycles], [fx.budget, 0, 0])).toBeLessThan(TOL);
    expect(dist(w[cycles], wStar)).toBeGreaterThan(1e-3);
  });
});

describe('C8. Revision keeps weights non-negative', () => {
  const c = [1, 1, -1];
  const fx = { a: c, w0: [1 / 3, 1 / 3, 1 / 3] };
  const k = 1 / 2;
  /** Unfloored Hebbian trajectory `c + (1 − k)^n (w^0 − c)`. */
  const unfloored = (n: number): Vec => add(c, scale((1 - k) ** n, sub(fx.w0, c)));
  const cycles = cyclesFor(1 - k, dist(fx.w0, c), TOL / 10);
  const rates = Array.from({ length: cycles }, () => k);

  it('fixture: c = (1, 1, −1); member 3 steps to −1/3, and d_3 = −1 < 0 at weight 0', () => {
    expect(fx.a.map((ai) => numericHebb(ai * X, X))).toEqual([1, 1, -1]);
    expect(unfloored(1)[2]).toBeCloseTo(-1 / 3, 12);
    expect(c[2] - 0).toBe(-1);
  });

  it.each(subjects)(
    '%s: weights ≥ 0 every cycle; w_3 = 0 from cycle 1; members 1, 2 follow 1 + (1 − k)^n (w^0 − 1)',
    (_, subject) => {
      const { w } = measureTrajectory(subject, fx, rates);
      w.forEach((wn, n) => {
        wn.forEach((wi) => expect(wi).toBeGreaterThanOrEqual(0));
        [0, 1].forEach((i) => expect(Math.abs(wn[i] - unfloored(n)[i])).toBeLessThan(TOL));
      });
      w.slice(1).forEach((wn) => expect(wn[2]).toBe(0));
    },
  );

  it('N-no-floor gives w_3^n = −1 + (1 − k)^n (w^0_3 + 1): −1/3 after cycle 1, converging to −1', () => {
    const { w } = measureTrajectory(nulls.noFloor, fx, rates);
    w.forEach((wn, n) => expect(Math.abs(wn[2] - unfloored(n)[2])).toBeLessThan(TOL));
    expect(w[1][2]).toBeLessThan(0);
    expect(Math.abs(w[cycles][2] - c[2])).toBeLessThan(TOL);
  });
});

describe('C9. LTP and LTD rates set learning and forgetting speeds independently', () => {
  const y = [1, -1];
  const w0 = [1, 0];
  const x = -1;
  const c = y.map((yi) => numericHebb(yi, x));
  const pairs: Rates[] = [
    { potentiation: 1 / 2, depression: 1 / 4 },
    { potentiation: 1 / 2, depression: 1 / 2 },
    { potentiation: 1 / 4, depression: 1 / 4 },
  ];
  const [base, otherDepression, otherPotentiation] = pairs;
  /** `w_1^m = max(0, c_1 + (1 − r)^m (w^0_1 − c_1))`: −1 + 2 (1 − r)^m. */
  const falling = (r: number, m: number): number => Math.max(0, c[0] + (1 - r) ** m * (w0[0] - c[0]));
  /** `w_2^m = c_2 + (1 − r₊)^m (w^0_2 − c_2)`: 1 − (1 − r₊)^m. */
  const rising = (r: number, m: number): number => c[1] + (1 - r) ** m * (w0[1] - c[1]);
  const cycles = Math.max(...pairs.map((p) => cyclesFor(1 - p.potentiation, Math.abs(w0[1] - c[1]), TOL / 10)));

  /** `[w^0, w^1, …]` under η = 1, no regulator. */
  function measureRates(subject: Subject, rates: Rates): Vec[] {
    const ids = idsFor(y.length);
    const pop = populate(ids.map((id, i) => ({ id, weight: w0[i], respond: () => y[i] })));
    const rep = subject.createRepertoire({
      members: pop.members,
      aggregator: subject.average(),
      diversity: subject.hebbian(numericHebb, rates),
    });
    rep.setLearningRate(1);
    return [w0, ...Array.from({ length: cycles }, () => weightVec(step(rep, pop, x), ids))];
  }

  it('fixture: c = (−1, 1); c_1 < w_1 and c_2 > w_2 on every cycle; pairs vary one rate at a time', () => {
    expect(c).toEqual([-1, 1]);
    pairs.forEach((p) => {
      for (let m = 0; m < cycles; m++) {
        expect(c[0]).toBeLessThan(falling(p.depression, m));
        // c_2 − w_2^m = (1 − r₊)^m (c_2 − w^0_2); rounding of w_2^m hides it.
        expect((1 - p.potentiation) ** m * (c[1] - w0[1])).toBeGreaterThan(0);
      }
    });
    expect(otherPotentiation.depression).toBe(base.depression);
    expect(otherPotentiation.potentiation).not.toBe(base.potentiation);
    expect(otherDepression.potentiation).toBe(base.potentiation);
    expect(otherDepression.depression).not.toBe(base.depression);
  });

  it.each(subjects)('%s: w_1 falls by r₋, w_2 rises by r₊; both end at (0, 1)', (_, subject) => {
    pairs.forEach((p) => {
      const w = measureRates(subject, p);
      w.forEach((wm, m) => {
        expect(Math.abs(wm[0] - falling(p.depression, m))).toBeLessThan(TOL);
        expect(Math.abs(wm[1] - rising(p.potentiation, m))).toBeLessThan(TOL);
      });
      expect(dist(w[cycles], [0, 1])).toBeLessThan(TOL);
    });
  });

  it.each(subjects)('%s: changing r₊ leaves member 1 unchanged; changing r₋ leaves member 2 unchanged', (_, subject) => {
    const b = measureRates(subject, base);
    const p = measureRates(subject, otherPotentiation);
    const d = measureRates(subject, otherDepression);
    b.forEach((wm, m) => {
      expect(Math.abs(p[m][0] - wm[0])).toBeLessThan(TOL);
      expect(Math.abs(d[m][1] - wm[1])).toBeLessThan(TOL);
    });
  });

  it('N-single-rate makes member 1 fall as max(0, −1 + 2 (1 − r₊)^m), so changing r₊ changes it', () => {
    const b = measureRates(nulls.singleRate, base);
    const p = measureRates(nulls.singleRate, otherPotentiation);
    b.forEach((wm, m) => expect(Math.abs(wm[0] - falling(base.potentiation, m))).toBeLessThan(TOL));
    expect(Math.max(...b.map((wm, m) => Math.abs(p[m][0] - wm[0])))).toBeGreaterThan(1e-3);
  });
});
