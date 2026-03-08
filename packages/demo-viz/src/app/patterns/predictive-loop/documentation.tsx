export function PredictiveLoopDocumentation() {
  return (
    <article className="max-w-3xl mx-auto space-y-8">
      {/* Overview */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          What is the Predictive Loop?
        </h3>
        <p className="text-sm text-text-secondary leading-relaxed">
          The Predictive Loop organizes processing as a hierarchy of layers that
          iteratively generate <Em>top-down predictions</Em> and propagate{' '}
          <Em>bottom-up error signals</Em> to refine an internal model. Rather
          than passively receiving input, the system actively conjectures what it
          expects to see — and only the <Em>surprise</Em> (prediction error)
          travels upward.
        </p>
      </section>

      {/* Neuroscience grounding */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          Neuroscience Grounding
        </h3>
        <p className="text-sm text-text-secondary leading-relaxed mb-3">
          In the cortex, deep layers (L5/6) send predictions down to lower
          areas, while superficial layers (L2/3) carry prediction errors upward.
          This bidirectional hierarchy means most of what flows between brain
          regions is <Em>error</Em>, not raw data — a radical bandwidth
          optimization.
        </p>
        <div className="rounded-lg border border-border-subtle bg-surface-raised p-4 space-y-2">
          <Reference
            label="Rao & Ballard 1999"
            text="Hierarchical model of visual cortex where each level predicts activity at the level below and only prediction errors propagate upward."
          />
          <Reference
            label="Friston 2010"
            text="Free energy principle — the brain minimizes surprise by updating its generative model, unifying perception, action, and learning under variational inference."
          />
          <Reference
            label="Murray et al. 2002"
            text="Intrinsic timescale gradients across cortical hierarchy support top-down temporal context for prediction."
          />
        </div>
      </section>

      {/* How it works */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          How It Works
        </h3>
        <div className="space-y-4">
          <Step
            number={1}
            title="Bottom-up evidence collection"
            description="Raw input enters at the lowest layer and propagates upward. Each layer transforms the signal, building increasingly abstract representations."
          />
          <Step
            number={2}
            title="Top-down prediction generation"
            description="Starting from the highest layer, each level generates a prediction of what it expects the layer below to report."
          />
          <Step
            number={3}
            title="Error computation"
            description="At each layer, the prediction is compared against the actual bottom-up signal. The mismatch becomes the prediction error."
          />
          <Step
            number={4}
            title="Model update"
            description="Each layer adjusts its internal model using its local error signal — no global loss function required."
          />
          <Step
            number={5}
            title="Iterative settling"
            description="Steps 1–4 repeat until the hierarchy converges (errors shrink below threshold) or the iteration budget is exhausted."
          />
        </div>
      </section>

      {/* Key concepts */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          Key Concepts
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Concept
            term="Prediction Error"
            definition="The mismatch between what a layer expects and what it actually receives. This is the only signal that drives learning."
          />
          <Concept
            term="Generative Model"
            definition="Each layer maintains an internal model that can generate predictions — it doesn't just classify, it imagines."
          />
          <Concept
            term="Hierarchical Inference"
            definition="Higher layers capture slower, more abstract regularities; lower layers handle fast, concrete details."
          />
          <Concept
            term="Settling / Convergence"
            definition="The hierarchy runs multiple predict-error-update sweeps until errors are minimized — analogous to Bayesian belief updating."
          />
        </div>
      </section>

      {/* API surface */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          Pattern API
        </h3>
        <div className="rounded-lg border border-border-subtle bg-surface-raised overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border-subtle">
                <th className="text-left px-4 py-2 text-text-muted font-medium">
                  Interface
                </th>
                <th className="text-left px-4 py-2 text-text-muted font-medium">
                  Role
                </th>
              </tr>
            </thead>
            <tbody className="text-text-secondary">
              <tr className="border-b border-border-subtle">
                <td className="px-4 py-2">
                  <code className="text-xs text-neural-300 bg-neural-900/30 px-1.5 py-0.5 rounded">
                    PredictiveLayer&lt;T&gt;
                  </code>
                </td>
                <td className="px-4 py-2">
                  A single level: <code className="text-xs">predict()</code>,{' '}
                  <code className="text-xs">computeError()</code>,{' '}
                  <code className="text-xs">update()</code>,{' '}
                  <code className="text-xs">state?()</code>
                </td>
              </tr>
              <tr className="border-b border-border-subtle">
                <td className="px-4 py-2">
                  <code className="text-xs text-neural-300 bg-neural-900/30 px-1.5 py-0.5 rounded">
                    PredictiveHierarchy&lt;T&gt;
                  </code>
                </td>
                <td className="px-4 py-2">
                  Orchestrates layers:{' '}
                  <code className="text-xs">layers</code>,{' '}
                  <code className="text-xs">process()</code>,{' '}
                  <code className="text-xs">settle()</code>,{' '}
                  <code className="text-xs">processWithTrace()</code>
                </td>
              </tr>
              <tr className="border-b border-border-subtle">
                <td className="px-4 py-2">
                  <code className="text-xs text-neural-300 bg-neural-900/30 px-1.5 py-0.5 rounded">
                    CycleTrace&lt;T&gt;
                  </code>
                </td>
                <td className="px-4 py-2">
                  Snapshot of one sweep: actuals, predictions, errors, output
                </td>
              </tr>
              <tr className="border-b border-border-subtle">
                <td className="px-4 py-2">
                  <code className="text-xs text-neural-300 bg-neural-900/30 px-1.5 py-0.5 rounded">
                    SettleOptions&lt;T&gt;
                  </code>
                </td>
                <td className="px-4 py-2">
                  Settling config:{' '}
                  <code className="text-xs">maxIterations</code>,{' '}
                  <code className="text-xs">hasConverged?()</code>
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2">
                  <code className="text-xs text-neural-300 bg-neural-900/30 px-1.5 py-0.5 rounded">
                    SettlingTrace&lt;T&gt;
                  </code>
                </td>
                <td className="px-4 py-2">
                  Full settling record: iterations, converged, iterationCount,
                  output
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-text-muted mt-2">
          Factory:{' '}
          <code className="text-neural-300 bg-neural-900/30 px-1 py-0.5 rounded">
            createPredictiveHierarchy(layers)
          </code>
        </p>
      </section>

      {/* Design properties */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          Design Properties
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <h4 className="text-sm font-medium text-green-400 mb-2">
              Benefits
            </h4>
            <ul className="space-y-1.5 text-sm text-text-secondary">
              <li className="flex gap-2">
                <span className="text-green-500 shrink-0">+</span>
                Local learning — no end-to-end backpropagation required
              </li>
              <li className="flex gap-2">
                <span className="text-green-500 shrink-0">+</span>
                Iterative refinement improves predictions over multiple passes
              </li>
              <li className="flex gap-2">
                <span className="text-green-500 shrink-0">+</span>
                Errors at any level provide an intrinsic surprise signal
              </li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-medium text-amber-400 mb-2">
              Liabilities
            </h4>
            <ul className="space-y-1.5 text-sm text-text-secondary">
              <li className="flex gap-2">
                <span className="text-amber-500 shrink-0">-</span>
                Convergence not guaranteed for arbitrary layer implementations
              </li>
              <li className="flex gap-2">
                <span className="text-amber-500 shrink-0">-</span>
                Deep hierarchies can be slow to settle
              </li>
              <li className="flex gap-2">
                <span className="text-amber-500 shrink-0">-</span>
                Requires careful initialization to avoid divergent errors
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* Software analogues */}
      <section>
        <h3 className="text-lg font-semibold text-text-primary mb-3">
          Software Analogues
        </h3>
        <p className="text-sm text-text-secondary leading-relaxed">
          The predict-error-update loop appears across software: React's virtual
          DOM diffing (predict next DOM, diff against actual, patch only
          changes), residual connections in ResNets (passing forward only the
          delta), operational transforms in collaborative editors (predict remote
          state, reconcile on conflict), and delta propagation in databases
          (replicate only changes, not full state).
        </p>
      </section>
    </article>
  );
}

/* ---------- small helper components ---------- */

function Em({ children }: { children: React.ReactNode }) {
  return <span className="text-text-primary font-medium">{children}</span>;
}

function Reference({ label, text }: { label: string; text: string }) {
  return (
    <div className="text-xs">
      <span className="text-neural-400 font-mono">{label}</span>
      <span className="text-text-muted ml-2">{text}</span>
    </div>
  );
}

function Step({
  number,
  title,
  description,
}: {
  number: number;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-3">
      <div className="shrink-0 w-6 h-6 rounded-full bg-neural-900/50 border border-neural-700/40 flex items-center justify-center">
        <span className="text-xs font-mono text-neural-400">{number}</span>
      </div>
      <div>
        <h4 className="text-sm font-medium text-text-primary">{title}</h4>
        <p className="text-sm text-text-muted mt-0.5">{description}</p>
      </div>
    </div>
  );
}

function Concept({
  term,
  definition,
}: {
  term: string;
  definition: string;
}) {
  return (
    <div className="rounded-lg border border-border-subtle bg-surface-raised p-3">
      <h4 className="text-sm font-medium text-neural-300 mb-1">{term}</h4>
      <p className="text-xs text-text-muted leading-relaxed">{definition}</p>
    </div>
  );
}
