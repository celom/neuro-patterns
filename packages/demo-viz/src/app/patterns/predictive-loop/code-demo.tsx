import { useState, useRef, useCallback } from 'react';
import {
  createPredictiveHierarchy,
  type PredictiveLayer,
  type CycleTrace,
} from '@neuro-patterns/neuro-patterns';

// ---------------------------------------------------------------------------
// Code Demo: Numeric Sensor Fusion
//
// Uses the REAL createPredictiveHierarchy and PredictiveLayer<number> from
// @neuro-patterns/neuro-patterns. Three concrete layers estimate temperature
// from noisy readings, each as a conjecture-machine at a different level.
// ---------------------------------------------------------------------------

interface TraceEntry {
  cycle: number;
  reading: number;
  /** The raw CycleTrace from the library */
  trace: CycleTrace<number>;
  /** Post-update model values for display */
  models: [number, number, number];
}

function createMicroLayer(initial: number): PredictiveLayer<number> & { model: number } {
  let model = initial;
  return {
    get model() { return model; },
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.3 * error; },
  };
}

function createMesoLayer(initial: number): PredictiveLayer<number> & { model: number } {
  let model = initial;
  return {
    get model() { return model; },
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.1 * error; },
  };
}

function createMacroLayer(initial: number): PredictiveLayer<number> & { model: number } {
  let model = initial;
  return {
    get model() { return model; },
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.02 * error; },
  };
}

function runSensorDemo(
  noisySeed: number,
): { entries: TraceEntry[]; readings: number[] } {
  // Seeded PRNG for reproducibility
  let seed = noisySeed;
  const rand = () => {
    seed = (seed * 16807 + 0) % 2147483647;
    return seed / 2147483647;
  };

  const groundTruth = (t: number) => 22 + 4 * Math.sin((t / 50) * Math.PI);

  const readings: number[] = [];
  for (let t = 0; t < 40; t++) {
    readings.push(groundTruth(t) + (rand() - 0.5) * 8);
  }

  // Create layers and wire them into the library's hierarchy
  const micro = createMicroLayer(20);
  const meso = createMesoLayer(20);
  const macro = createMacroLayer(22);

  const hierarchy = createPredictiveHierarchy<number>([micro, meso, macro]);

  const entries: TraceEntry[] = [];

  for (let t = 0; t < readings.length; t++) {
    const reading = readings[t];

    // Run one full cycle through the REAL library hierarchy
    const trace = hierarchy.processWithTrace(reading);

    entries.push({
      cycle: t + 1,
      reading,
      trace,
      models: [micro.model, meso.model, macro.model],
    });
  }

  return { entries, readings };
}

// ---------------------------------------------------------------------------
// Code Demo Component
// ---------------------------------------------------------------------------

export function PredictiveLoopCodeDemo() {
  const [result, setResult] = useState<{
    entries: TraceEntry[];
    readings: number[];
  } | null>(null);
  const [visibleCycles, setVisibleCycles] = useState(0);
  const intervalRef = useRef<number | null>(null);

  const handleRun = useCallback(() => {
    const res = runSensorDemo(Date.now() % 1e6);
    setResult(res);
    setVisibleCycles(0);

    let count = 0;
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      count++;
      setVisibleCycles(count);
      if (count >= res.entries.length) {
        if (intervalRef.current) clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }, 120);
  }, []);

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      {/* Source code display */}
      <div className="bg-surface-raised border border-border-subtle rounded-md overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border-subtle">
          <span className="text-xs text-text-muted font-mono">
            sensor-fusion.ts
          </span>
          <button
            onClick={handleRun}
            className="px-3 py-1 text-xs font-medium bg-neural-900/40 hover:bg-neural-800/40 text-neural-300 rounded transition-colors"
          >
            Run Demo
          </button>
        </div>
        <pre className="p-4 text-xs font-mono leading-relaxed overflow-x-auto text-text-secondary">
          <code>{codeSource}</code>
        </pre>
      </div>

      {/* Live Output */}
      {result && (
        <div className="bg-surface-raised border border-border-subtle rounded-md overflow-hidden">
          <div className="px-4 py-2 border-b border-border-subtle">
            <span className="text-xs text-text-muted font-mono">
              CycleTrace output — from hierarchy.processWithTrace(reading)
            </span>
          </div>

          {/* Mini chart */}
          <div className="px-4 pt-3">
            <MiniChart
              readings={result.readings}
              entries={result.entries}
              visibleCycles={visibleCycles}
            />
          </div>

          {/* Trace table */}
          <div className="px-4 py-3 max-h-64 overflow-y-auto">
            <table className="w-full text-[11px] font-mono">
              <thead>
                <tr className="text-text-muted">
                  <th className="text-left py-1 pr-2">#</th>
                  <th className="text-right pr-2">Reading</th>
                  <th className="text-right pr-2 text-axon-500">
                    Micro
                  </th>
                  <th className="text-right pr-2 text-neural-500">
                    Meso
                  </th>
                  <th className="text-right pr-2 text-synapse-500">
                    Macro
                  </th>
                  <th className="text-right">Output</th>
                </tr>
              </thead>
              <tbody>
                {result.entries.slice(0, visibleCycles).map((t) => (
                  <tr
                    key={t.cycle}
                    className="border-t border-border-subtle/50"
                  >
                    <td className="py-0.5 pr-2 text-text-muted">
                      {t.cycle}
                    </td>
                    <td className="text-right pr-2 text-text-secondary">
                      {t.reading.toFixed(1)}
                    </td>
                    <td className="text-right pr-2 text-axon-400">
                      {t.models[0].toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.trace.errors[0] > 0 ? '+' : ''}
                        {t.trace.errors[0].toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right pr-2 text-neural-400">
                      {t.models[1].toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.trace.errors[1] > 0 ? '+' : ''}
                        {t.trace.errors[1].toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right pr-2 text-synapse-400">
                      {t.models[2].toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.trace.errors[2] > 0 ? '+' : ''}
                        {t.trace.errors[2].toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right text-text-primary">
                      {t.trace.output.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Mini Chart — readings vs. hierarchy output
// ---------------------------------------------------------------------------

function MiniChart({
  readings,
  entries,
  visibleCycles,
}: {
  readings: number[];
  entries: TraceEntry[];
  visibleCycles: number;
}) {
  const w = 600;
  const h = 120;
  const pad = 20;

  const allVals = [...readings, ...entries.map((t) => t.trace.output)];
  const min = Math.min(...allVals) - 1;
  const max = Math.max(...allVals) + 1;
  const range = max - min || 1;

  const toX = (i: number) => pad + (i / (readings.length - 1)) * (w - 2 * pad);
  const toY = (v: number) => h - pad - ((v - min) / range) * (h - 2 * pad);

  const readingPath = readings
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(v)}`)
    .join(' ');

  const outputPath = entries
    .slice(0, visibleCycles)
    .map(
      (t, i) =>
        `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(t.trace.output)}`,
    )
    .join(' ');

  const microPath = entries
    .slice(0, visibleCycles)
    .map(
      (t, i) =>
        `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(t.models[0])}`,
    )
    .join(' ');

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full max-w-[600px]"
        preserveAspectRatio="xMidYMid meet"
      >
        {[0.25, 0.5, 0.75].map((f) => (
          <line
            key={f}
            x1={pad}
            y1={pad + f * (h - 2 * pad)}
            x2={w - pad}
            y2={pad + f * (h - 2 * pad)}
            stroke="var(--color-border-subtle)"
            strokeWidth="0.5"
          />
        ))}

        <path
          d={readingPath}
          fill="none"
          stroke="var(--color-text-muted)"
          strokeWidth="1"
          strokeDasharray="2,2"
          opacity={0.5}
        />

        {visibleCycles > 1 && (
          <path
            d={microPath}
            fill="none"
            stroke="var(--color-axon-500)"
            strokeWidth="1"
            opacity={0.5}
          />
        )}

        {visibleCycles > 1 && (
          <path
            d={outputPath}
            fill="none"
            stroke="var(--color-neural-400)"
            strokeWidth="2"
          />
        )}

        <text x={pad} y={12} fontSize="9" fill="var(--color-text-muted)">
          --- noisy readings
        </text>
        <text x={pad + 120} y={12} fontSize="9" fill="var(--color-axon-500)">
          micro (fast)
        </text>
        <text
          x={pad + 210}
          y={12}
          fontSize="9"
          fill="var(--color-neural-400)"
        >
          macro output (smooth)
        </text>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Source code string — shows the actual library API usage
// ---------------------------------------------------------------------------

const codeSource = `import { createPredictiveHierarchy, PredictiveLayer } from '@neuro-patterns/neuro-patterns';

// Three-layer temperature estimation hierarchy.
// Each layer is a conjecture-machine at a different level of abstraction.

// Layer 0 (Micro): CONJECTURE — "The next sensor reading will be ~X"
// Refuted by: actual sensor reading. Fast adaptation (lr=0.3).
function createMicroLayer(initial: number): PredictiveLayer<number> {
  let model = initial;
  return {
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.3 * error; },
  };
}

// Layer 1 (Meso): CONJECTURE — "The smoothed trend is ~Y"
// Refuted by: micro layer's updated estimate. Medium adaptation (lr=0.1).
function createMesoLayer(initial: number): PredictiveLayer<number> {
  let model = initial;
  return {
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.1 * error; },
  };
}

// Layer 2 (Macro): CONJECTURE — "The environment is ~Z°C"
// Refuted by: meso layer's updated estimate. Slow, stable priors (lr=0.02).
function createMacroLayer(initial: number): PredictiveLayer<number> {
  let model = initial;
  return {
    predict: () => model,
    computeError: (prediction, actual) => actual - prediction,
    update: (error) => { model += 0.02 * error; },
  };
}

// Wire layers into the library's createPredictiveHierarchy
const hierarchy = createPredictiveHierarchy([
  createMicroLayer(20),   // Fast: tracks raw sensor noise
  createMesoLayer(20),    // Medium: smooths short-term fluctuations
  createMacroLayer(22),   // Slow: captures environmental baseline
]);

// Feed noisy temperature readings — watch the hierarchy converge.
// KEY INSIGHT: This is NOT curve-fitting. Each layer tests a CONJECTURE
// against EVIDENCE and REVISES its theory. The hierarchy converges on
// an EXPLANATION of the temperature, not just a running average.

for (const reading of readings) {
  const trace = hierarchy.processWithTrace(reading);
  // trace.predictions — each layer's conjecture BEFORE seeing evidence
  // trace.errors      — each layer's refutation signal
  // trace.actuals     — evidence arriving at each layer (bottom-up)
  // trace.output      — the hierarchy's best explanation
}`;
