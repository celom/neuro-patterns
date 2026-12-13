/**
 * Thesis tests for docs/counterfactual-engine.md.
 *
 * Each claim is a measurement over a subject: the engine factory with its
 * built-in parts (layer simulator, generators, trace bridge) and the reference
 * evaluator. The library subject must meet the guarantee against the spec's
 * closed forms; each named null model (a mutant subject) must not. The control
 * subject is written from the JSDoc; it validates fixtures and ground truth.
 *
 * Fixtures use `T = number`: the reference layer `predict(s) = w s + b`,
 * evaluator `v = |f(h) − f(a)|`, and shift interventions `do_δ(s) = s + δ`
 * labelled by their `variable`. A trace's priority is its marker's arousal
 * (`toSomaticMarker`).
 */
import {
  absoluteContrast,
  createCounterfactualEngine,
  divergenceDrivenGenerator,
  errorDrivenGenerator,
  outcomesAsTraces,
  predictiveLayerAsSimulator,
  stochasticGenerator,
  type ContrastiveEvaluator,
  type CounterfactualEngine,
  type CounterfactualEngineConfig,
  type CounterfactualOutcome,
  type DecoupledSimulator,
  type GenerationContext,
  type Intervention,
  type Scenario,
  type ScenarioGenerator,
} from './counterfactual-engine.js';
import { toSomaticMarker, type Trace } from './memory-consolidation.js';
import { createPredictiveHierarchy, type PredictiveLayer } from './predictive-loop.js';

type N = number;
type MakeIntervention = (actual: N, idx: number) => Intervention<N>;
type Perturb = (actual: N, breadth: number) => Intervention<N>;

const TOL = 1e-12;

// ---------------------------------------------------------------- reference parts

/** `predict(s) = w s + b`; `update` takes a gradient step on w, b and the state. */
class ReferenceLayer implements PredictiveLayer<N> {
  constructor(
    private w: number,
    private b: number,
    private mu = 0,
    private readonly eta = 0.1,
  ) {}

  predict(state: N): N {
    return this.w * state + this.b;
  }

  computeError(prediction: N, signal: N): N {
    return signal - prediction;
  }

  update(errorBelow: N, errorAbove: N | undefined, precision: number): void {
    const e = precision * errorBelow;
    const mu = this.mu;
    this.mu += this.eta * (this.w * e - precision * (errorAbove ?? 0));
    this.w += this.eta * e * mu;
    this.b += this.eta * e;
  }

  state(): N {
    return this.mu;
  }
}

const shift = (delta: number, variable = String(delta)): Intervention<N> => ({
  variable,
  apply: (s) => s + delta,
});

const scenarioOf = (actual: N, intervention: Intervention<N>, source: string): Scenario<N> => ({
  actual,
  interventions: [intervention],
  hypothetical: intervention.apply(actual),
  source,
});

/** User-supplied generator: one shift per δ. */
const shiftGenerator = (deltas: number[], source: string): ScenarioGenerator<N> => ({
  generate: (actual) => deltas.map((d) => scenarioOf(actual, shift(d), source)),
});

const context = (patch: Partial<GenerationContext<N>> = {}): GenerationContext<N> => ({
  recentErrors: [],
  recentDivergences: [],
  narrativeEpisodes: [],
  explorationBreadth: 0,
  ...patch,
});

const variableOf = (s: Scenario<N>): string => s.interventions[0].variable;
const priorityOf = (t: Trace<N>): number => t.marker.arousal;

// ---------------------------------------------------------------- subjects

interface Subject {
  createEngine: (config: CounterfactualEngineConfig<N>) => CounterfactualEngine<N>;
  layerSimulator: (layer: PredictiveLayer<N>) => DecoupledSimulator<N>;
  errorDriven: (make: MakeIntervention, topK?: number) => ScenarioGenerator<N>;
  divergenceDriven: (make: MakeIntervention, topK?: number) => ScenarioGenerator<N>;
  stochastic: (perturb: Perturb, count: number) => ScenarioGenerator<N>;
  evaluator: () => ContrastiveEvaluator<N>;
  outcomesAsTraces: (outcomes: readonly CounterfactualOutcome<N>[], scale: number, clock?: () => number) => Trace<N>[];
}

const library: Subject = {
  createEngine: createCounterfactualEngine,
  layerSimulator: predictiveLayerAsSimulator,
  errorDriven: errorDrivenGenerator,
  divergenceDriven: divergenceDrivenGenerator,
  stochastic: stochasticGenerator,
  evaluator: absoluteContrast,
  outcomesAsTraces,
};

type EngineAblation = 'none' | 'raw-actual' | 'truncate-first' | 'unsorted';

/** `createCounterfactualEngine`'s JSDoc with one step ablated. */
const engineOf =
  (ablation: EngineAblation): Subject['createEngine'] =>
  (config) => ({
    evaluate(actual, ctx) {
      let scenarios = config.generators.flatMap((g) => g.generate(actual, ctx));
      if (ablation === 'truncate-first') scenarios = scenarios.slice(0, config.maxScenarios);
      if (scenarios.length === 0) return [];
      const actualOutcome = config.simulator.simulate(actual);
      const outcomes = scenarios.map((scenario) => {
        const simulatedOutcome = config.simulator.simulate(scenario.hypothetical);
        const reference = ablation === 'raw-actual' ? actual : actualOutcome;
        return { scenario, simulatedOutcome, actualOutcome, contrastiveValue: config.evaluator.contrast(simulatedOutcome, reference) };
      });
      const ranked = ablation === 'unsorted' ? outcomes : [...outcomes].sort((x, y) => y.contrastiveValue - x.contrastiveValue);
      return ranked.slice(0, config.maxScenarios);
    },
  });

/** `predictiveLayerAsSimulator`; N-coupled updates on `f(a) − f(h)`, a the layer's state. */
const simulatorOf =
  (coupled: boolean): Subject['layerSimulator'] =>
  (layer) => ({
    simulate(h) {
      const outcome = layer.predict(h);
      if (coupled) layer.update(layer.computeError(outcome, layer.predict(layer.state())), undefined, 1);
      return outcome;
    },
  });

/** Magnitude-driven generators; N-magnitude-blind keeps index order. */
const magnitudeDrivenOf =
  (signal: (ctx: GenerationContext<N>) => readonly number[], source: string, blind: boolean) =>
  (make: MakeIntervention, topK?: number): ScenarioGenerator<N> => ({
    generate(actual, ctx) {
      const s = signal(ctx);
      const idx = s.map((_, j) => j);
      if (!blind) idx.sort((i, j) => Math.abs(s[j]) - Math.abs(s[i]));
      return idx.slice(0, topK ?? idx.length).map((j) => scenarioOf(actual, make(actual, j), source));
    },
  });

/** `stochasticGenerator`; N-breadth-ignored passes β = 1. */
const stochasticOf =
  (breadthIgnored: boolean): Subject['stochastic'] =>
  (perturb, count) => ({
    generate: (actual, ctx) =>
      Array.from({ length: count }, () =>
        scenarioOf(actual, perturb(actual, breadthIgnored ? 1 : ctx.explorationBreadth), 'stochastic'),
      ),
  });

/** `outcomesAsTraces`; N-flat-priority gives every trace priority s. */
const tracesOf =
  (flat: boolean): Subject['outcomesAsTraces'] =>
  (outcomes, scale, clock = Date.now) => {
    const now = clock();
    return outcomes.map((o, i) => ({
      content: o.simulatedOutcome,
      timestamp: now + i,
      marker: toSomaticMarker(flat ? scale : o.contrastiveValue * scale),
    }));
  };

const control: Subject = {
  createEngine: engineOf('none'),
  layerSimulator: simulatorOf(false),
  errorDriven: magnitudeDrivenOf((c) => c.recentErrors, 'error-driven', false),
  divergenceDriven: magnitudeDrivenOf((c) => c.recentDivergences, 'divergence-driven', false),
  stochastic: stochasticOf(false),
  evaluator: () => ({ contrast: (simulated, actual) => Math.abs(simulated - actual) }),
  outcomesAsTraces: tracesOf(false),
};

const subjects: [string, Subject][] = [
  ['library', library],
  ['control (JSDoc)', control],
];

const mutant = (patch: Partial<Subject>): Subject => ({ ...control, ...patch });

const nulls = {
  coupled: mutant({ layerSimulator: simulatorOf(true) }),
  rawActual: mutant({ createEngine: engineOf('raw-actual') }),
  truncateFirst: mutant({ createEngine: engineOf('truncate-first') }),
  unsorted: mutant({ createEngine: engineOf('unsorted') }),
  magnitudeBlind: mutant({
    errorDriven: magnitudeDrivenOf((c) => c.recentErrors, 'error-driven', true),
    divergenceDriven: magnitudeDrivenOf((c) => c.recentDivergences, 'divergence-driven', true),
  }),
  breadthIgnored: mutant({ stochastic: stochasticOf(true) }),
  flatPriority: mutant({ outcomesAsTraces: tracesOf(true) }),
};

// ---------------------------------------------------------------- measurements

/** Observables of one outcome, without intervention closures. */
const observe = (o: CounterfactualOutcome<N>) => ({
  variable: variableOf(o.scenario),
  source: o.scenario.source,
  hypothetical: o.scenario.hypothetical,
  simulatedOutcome: o.simulatedOutcome,
  actualOutcome: o.actualOutcome,
  contrastiveValue: o.contrastiveValue,
});

/** One evaluation through the reference layer; records every simulated input. */
function evaluateThrough(
  subject: Subject,
  layer: PredictiveLayer<N>,
  generators: ScenarioGenerator<N>[],
  actual: N,
  maxScenarios: number,
  ctx = context(),
) {
  const simulated: N[] = [];
  const inner = subject.layerSimulator(layer);
  const simulator = { simulate: (h: N) => (simulated.push(h), inner.simulate(h)) };
  const engine = subject.createEngine({ simulator, generators, evaluator: subject.evaluator(), maxScenarios });
  return { outcomes: engine.evaluate(actual, ctx).map(observe), simulated };
}

// ---------------------------------------------------------------- claims

describe('C1. Simulation is offline', () => {
  const make = () => new ReferenceLayer(2, 0.5, 1.5);
  const deltas = [1, -2, 0.5];
  const probes = [-1, 0, 2];
  const input = 3;
  const sweeps = 5;

  const settle = (layer: PredictiveLayer<N>) =>
    createPredictiveHierarchy([layer]).settle(input, { maxIterations: sweeps }).iterations;

  function measure(subject: Subject) {
    const layer = make();
    const a = layer.state();
    const before = { state: layer.state(), predict: probes.map((s) => layer.predict(s)) };
    const engine = subject.createEngine({
      simulator: subject.layerSimulator(layer),
      generators: [shiftGenerator(deltas, 'shift')],
      evaluator: subject.evaluator(),
      maxScenarios: deltas.length,
    });
    const first = engine.evaluate(a, context()).map(observe);
    const second = engine.evaluate(a, context()).map(observe);
    const after = { state: layer.state(), predict: probes.map((s) => layer.predict(s)) };
    return { before, after, first, second, sweeps: settle(layer), twin: settle(make()) };
  }

  it('fixture: update changes predict; every hypothetical differs from a', () => {
    const layer = make();
    const before = probes.map((s) => layer.predict(s));
    layer.update(1, undefined, 1);
    expect(probes.map((s) => layer.predict(s))).not.toEqual(before);
    deltas.forEach((d) => expect(d).not.toBe(0));
  });

  it.each(subjects)('%s: state and predict unchanged; hierarchy matches its twin; repeated evaluations equal', (_, subject) => {
    const r = measure(subject);
    expect(r.after).toEqual(r.before);
    expect(r.sweeps).toEqual(r.twin);
    expect(r.second).toEqual(r.first);
  });

  it('N-coupled changes predict; the hierarchy diverges from its twin; a second evaluation differs', () => {
    const r = measure(nulls.coupled);
    expect(r.after.predict).not.toEqual(r.before.predict);
    expect(r.sweeps).not.toEqual(r.twin);
    expect(r.second).not.toEqual(r.first);
  });
});

describe("C2. The contrast isolates the intervention's effect", () => {
  const w = 2;
  const deltas = [0, 1, 3, -0.25];
  /** (a, b): the first two share a, the last two share b. */
  const cases = [
    { a: 1.5, b: 0.5 },
    { a: 1.5, b: -3 },
    { a: -4, b: -3 },
  ];
  const measure = (subject: Subject, { a, b }: { a: number; b: number }) =>
    evaluateThrough(subject, new ReferenceLayer(w, b), [shiftGenerator(deltas, 'shift')], a, deltas.length).outcomes;
  const valueOf = (outcomes: ReturnType<typeof measure>, d: number) =>
    outcomes.find((o) => o.variable === String(d))?.contrastiveValue ?? NaN;
  /** N-raw-actual: `|w (a + δ) + b − a|`. */
  const raw = (a: number, b: number, d: number) => Math.abs(w * (a + d) + b - a);

  it('fixture: |w δ| distinct; |(w − 1) a + b| > 0; null scores distinct per case', () => {
    expect(new Set(deltas.map((d) => Math.abs(w * d))).size).toBe(deltas.length);
    cases.forEach(({ a, b }) => {
      expect(Math.abs((w - 1) * a + b)).toBeGreaterThan(1e-3);
      expect(new Set(deltas.map((d) => raw(a, b, d))).size).toBe(deltas.length);
    });
  });

  it.each(subjects)('%s: actual outcome f(a); v = |w δ| for every a, b; identity scores 0', (_, subject) => {
    cases.forEach((c) => {
      const outcomes = measure(subject, c);
      expect(outcomes).toHaveLength(deltas.length);
      outcomes.forEach((o) => expect(o.actualOutcome).toBe(w * c.a + c.b));
      deltas.forEach((d) => expect(Math.abs(valueOf(outcomes, d) - Math.abs(w * d))).toBeLessThan(TOL));
      expect(valueOf(outcomes, 0)).toBe(0);
    });
  });

  it('N-raw-actual scores |w (a + δ) + b − a|: depends on b; identity scores |(w − 1) a + b| > 0', () => {
    const [c1, c2] = cases;
    cases.forEach((c) => {
      const outcomes = measure(nulls.rawActual, c);
      deltas.forEach((d) => expect(Math.abs(valueOf(outcomes, d) - raw(c.a, c.b, d))).toBeLessThan(TOL));
      expect(valueOf(outcomes, 0)).toBeGreaterThan(1e-3);
    });
    const v1 = measure(nulls.rawActual, c1);
    const v2 = measure(nulls.rawActual, c2);
    deltas.forEach((d) => expect(Math.abs(valueOf(v1, d) - valueOf(v2, d))).toBeGreaterThan(1e-3));
  });
});

describe('C3. The budget keeps the highest-contrast scenarios across generators', () => {
  const w = 2;
  const b = 0.5;
  const a = 1.5;
  const first = [1, -2, 0.5];
  const second = [-0.25, 4, 3];
  const K = 3;
  const all = [...first, ...second];
  const value = (d: number) => Math.abs(w * d);
  const top = [...all].sort((x, y) => value(y) - value(x)).slice(0, K);
  const best = top[0];

  const measure = (subject: Subject) =>
    evaluateThrough(
      subject,
      new ReferenceLayer(w, b),
      [shiftGenerator(first, 'first'), shiftGenerator(second, 'second')],
      a,
      K,
    );

  it('fixture: S > K; v distinct; the highest-v scenario is from the second generator; first K generated are not the top K, nor descending', () => {
    expect(all.length).toBeGreaterThan(K);
    expect(new Set(all.map(value)).size).toBe(all.length);
    expect(second).toContain(best);
    expect(first).not.toContain(best);
    expect(all.slice(0, K).map(value)).not.toEqual([...all.slice(0, K)].map(value).sort((x, y) => y - x));
  });

  it.each(subjects)('%s: simulates all S scenarios; returns the K largest v, descending', (_, subject) => {
    const { outcomes, simulated } = measure(subject);
    all.forEach((d) => expect(simulated).toContain(a + d));
    expect(outcomes.map((o) => o.variable)).toEqual(top.map(String));
    outcomes.forEach((o, i) => expect(Math.abs(o.contrastiveValue - value(top[i]))).toBeLessThan(TOL));
  });

  it('N-truncate-first drops the highest-v scenario', () => {
    const { outcomes, simulated } = measure(nulls.truncateFirst);
    expect(simulated).not.toContain(a + best);
    expect(outcomes.map((o) => o.variable)).not.toContain(String(best));
  });

  it('N-unsorted returns the K first generated, in generation order', () => {
    const { outcomes } = measure(nulls.unsorted);
    expect(outcomes.map((o) => o.variable)).toEqual(all.slice(0, K).map(String));
  });
});

describe('C4. Exploration targets the largest signals', () => {
  const a = 1.5;
  const k = 2;
  const e = [0.5, -1, 2, -3];
  const g = [4, -0.25, 2.5, -1.5];
  /** `δ_j`: generators shift by the entry's δ, labelled by its index. */
  const deltas = [1, 2, 4, 8];
  const make: MakeIntervention = (_, j) => shift(deltas[j], String(j));
  const byMagnitude = (s: number[]) =>
    s
      .map((_, j) => j)
      .sort((i, j) => Math.abs(s[j]) - Math.abs(s[i]))
      .slice(0, k);

  const indices = (generator: ScenarioGenerator<N>, ctx: GenerationContext<N>) =>
    generator.generate(a, ctx).map((s) => ({ idx: Number(variableOf(s)), hypothetical: s.hypothetical }));
  const measure = (subject: Subject, errors = e, divergences = g) => {
    const ctx = context({ recentErrors: errors, recentDivergences: divergences });
    return {
      error: indices(subject.errorDriven(make, k), ctx),
      divergence: indices(subject.divergenceDriven(make, k), ctx),
    };
  };
  const expectIndices = (got: { idx: number; hypothetical: N }[], want: number[]) => {
    expect(got.map((s) => s.idx)).toEqual(want);
    got.forEach((s) => expect(s.hypothetical).toBe(a + deltas[s.idx]));
  };

  it('fixture: |e_j|, |g_j| distinct; the largest |e_j| is negative and last; top k ≠ 0..k−1', () => {
    expect(new Set(e.map(Math.abs)).size).toBe(e.length);
    expect(new Set(g.map(Math.abs)).size).toBe(g.length);
    const last = e.length - 1;
    expect(byMagnitude(e)[0]).toBe(last);
    expect(e[last]).toBeLessThan(0);
    [e, g].forEach((s) => expect(byMagnitude(s)).not.toEqual([0, 1]));
  });

  it.each(subjects)('%s: each generator takes the k largest |signal| indices, descending; ignores the other signal', (_, subject) => {
    const r = measure(subject);
    expectIndices(r.error, byMagnitude(e));
    expectIndices(r.divergence, byMagnitude(g));
    expect(measure(subject, e, [...e].reverse()).error).toEqual(r.error);
    expect(measure(subject, [...g].reverse(), g).divergence).toEqual(r.divergence);
  });

  it('N-magnitude-blind intervenes on indices 0..k−1', () => {
    const r = measure(nulls.magnitudeBlind);
    expectIndices(r.error, [0, 1]);
    expectIndices(r.divergence, [0, 1]);
  });
});

describe('C5. Exploration breadth sets the perturbation scale', () => {
  const w = 2;
  const b = 0.5;
  const a = 1.5;
  const u = [1, -2, 0.75];
  const betas = [0, 0.5, 2];

  /** `perturb(a, β) = do_{β u_i}` for the i-th call, labelled i. */
  const perturbation = (): Perturb => {
    let i = 0;
    return (_, beta) => {
      const j = i++;
      return shift(beta * u[j], String(j));
    };
  };
  const measure = (subject: Subject, beta: number) => {
    const generator = subject.stochastic(perturbation(), u.length);
    const { outcomes } = evaluateThrough(subject, new ReferenceLayer(w, b), [generator], a, u.length, context({ explorationBreadth: beta }));
    return [...outcomes].sort((x, y) => Number(x.variable) - Number(y.variable));
  };

  it('fixture: u_i ≠ 0; |w β u_i| distinct for β > 0', () => {
    u.forEach((ui) => expect(ui).not.toBe(0));
    betas.filter((beta) => beta > 0).forEach((beta) => expect(new Set(u.map((ui) => Math.abs(w * beta * ui))).size).toBe(u.length));
  });

  it.each(subjects)('%s: hypothetical i is a + β u_i and scores |w β u_i|; at β = 0, a and 0', (_, subject) => {
    betas.forEach((beta) => {
      const outcomes = measure(subject, beta);
      expect(outcomes).toHaveLength(u.length);
      outcomes.forEach((o, i) => {
        expect(o.hypothetical).toBe(a + beta * u[i]);
        expect(Math.abs(o.contrastiveValue - Math.abs(w * beta * u[i]))).toBeLessThan(TOL);
      });
    });
    measure(subject, 0).forEach((o) => {
      expect(o.hypothetical).toBe(a);
      expect(o.contrastiveValue).toBe(0);
    });
  });

  it('N-breadth-ignored yields the same hypotheticals for every β', () => {
    const [first, ...rest] = betas.map((beta) => measure(nulls.breadthIgnored, beta).map((o) => o.hypothetical));
    rest.forEach((h) => expect(h).toEqual(first));
  });
});

describe('C6. Contrast sets memory priority', () => {
  const w = 2;
  const b = 0.5;
  const a = 1.5;
  const deltas = [0, 1, 3, -0.25];
  const s = 0.1;
  const clock = () => 100;

  const measure = (subject: Subject) => {
    const layer = new ReferenceLayer(w, b);
    const engine = subject.createEngine({
      simulator: subject.layerSimulator(layer),
      generators: [shiftGenerator(deltas, 'shift')],
      evaluator: subject.evaluator(),
      maxScenarios: deltas.length,
    });
    const outcomes = engine.evaluate(a, context());
    return { outcomes, traces: subject.outcomesAsTraces(outcomes, s, clock) };
  };

  it('fixture: s > 0; v distinct across scenarios', () => {
    expect(s).toBeGreaterThan(0);
    expect(new Set(deltas.map((d) => Math.abs(w * d))).size).toBe(deltas.length);
  });

  it.each(subjects)('%s: trace i holds f(h_i) with priority s v_i; larger v, higher priority', (_, subject) => {
    const { outcomes, traces } = measure(subject);
    expect(traces).toHaveLength(outcomes.length);
    traces.forEach((t, i) => {
      expect(t.content).toBe(w * outcomes[i].scenario.hypothetical + b);
      expect(Math.abs(priorityOf(t) - s * outcomes[i].contrastiveValue)).toBeLessThan(TOL);
    });
    outcomes.forEach((oi, i) =>
      outcomes.forEach((oj, j) => {
        if (oi.contrastiveValue > oj.contrastiveValue) expect(priorityOf(traces[i])).toBeGreaterThan(priorityOf(traces[j]));
      }),
    );
  });

  it('N-flat-priority gives equal priority to outcomes with different v', () => {
    const { outcomes, traces } = measure(nulls.flatPriority);
    expect(new Set(outcomes.map((o) => o.contrastiveValue)).size).toBe(outcomes.length);
    traces.forEach((t) => expect(priorityOf(t)).toBe(s));
  });
});
