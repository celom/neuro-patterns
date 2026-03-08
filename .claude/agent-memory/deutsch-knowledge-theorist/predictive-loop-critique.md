# Predictive Loop Pattern Critique (2026-03-08)

## Diagnosis: Pattern Fails Hard-to-Vary Test

Three structural gaps identified where demo fights the pattern:

### Gap 1: Single sweep vs iterative settling
- `processWithTrace()` runs ONE bottom-up + ONE top-down pass
- Demo adds manual second top-down pass (simulation.ts lines 386-406)
- Library call could be replaced with no-op and demo would still work
- **Verdict**: Non-load-bearing orchestration

### Gap 2: predict(context) ignores context
- Every concrete layer returns internal beliefs, discards context argument
- Context parameter is easy to vary (removable without consequence)
- Without context-conditioned prediction, bidirectional flow is structurally present but semantically inert

### Gap 3: Opaque layers require escape hatch
- Demo extends with `InstrumentedLayer` (getBeliefs, resize)
- Not visualization convenience -- structural necessity
- Pattern's own orchestration is insufficient for the phenomenon it claims

## Position: Extend with Three Specific Changes

### 1. Iterative settling (parameterized convergence)
- `SettlingConfig<T>` with maxIterations + hasConverged predicate
- Both components load-bearing: remove maxIterations -> non-termination risk; remove hasConverged -> arbitrary iteration
- Settling IS the phenomenon, not an implementation detail
- The WHAT: hierarchy settles to locally consistent beliefs. The HOW: specific convergence criteria.

### 2. Context-dependent prediction
- predict(context) must be structurally expected to USE its argument
- Context = higher layer's current best conjecture
- Without this, "bidirectional" is false advertising

### 3. Minimal read-only introspection
- Optional `ReadableLayer<T>` extension, not baked into base interface
- Justified by hierarchy's need for convergence checking + top-down context passing
- NOT breaking opacity for visualization -- recognizing that layer state is part of explanatory structure

## What Should NOT Change
- predict/computeError/update triad (Popperian core)
- Bottom-to-top layer ordering
- CycleTrace observability (but extend to SettlingTrace for iteration history)

## Constructor-Theoretic Framing
- Current: constructor performs {input + beliefs} -> {updated beliefs + errors} ONCE
- Corrected: constructor performs {input + beliefs} -> {settled beliefs locally consistent across layers}
- Single pass does not achieve the claimed transformation

## Key Argument Against "WHAT vs HOW" Objection
- Iteration is structural, not implementational
- Analogy: a "sorting pattern" that shuffles once is not capturing sorting
- The settling IS the explanatory content of predictive coding
- Number of iterations = HOW; fact that settling occurs = WHAT
