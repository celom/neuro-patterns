import { useState, useRef, useCallback } from 'react';

// ---------------------------------------------------------------------------
// Code Demo: Numeric Sensor Fusion
//
// Three-layer PredictiveLayer<number> hierarchy that estimates temperature
// from noisy readings. Each layer is a conjecture-machine at a different
// level of abstraction, framed with Popperian commentary.
// ---------------------------------------------------------------------------

interface TraceEntry {
  cycle: number;
  reading: number;
  layers: {
    conjecture: number;
    evidence: number;
    error: number;
    updatedConjecture: number;
  }[];
  output: number;
}

function runSensorDemo(
  noisySeed: number,
): { traces: TraceEntry[]; readings: number[] } {
  // Seeded PRNG for reproducibility
  let seed = noisySeed;
  const rand = () => {
    seed = (seed * 16807 + 0) % 2147483647;
    return seed / 2147483647;
  };

  // Ground truth: temperature follows a gentle sine wave (diurnal cycle)
  const groundTruth = (t: number) => 22 + 4 * Math.sin((t / 50) * Math.PI);

  // Noisy sensor readings
  const readings: number[] = [];
  for (let t = 0; t < 40; t++) {
    readings.push(groundTruth(t) + (rand() - 0.5) * 8);
  }

  // Three-layer hierarchy
  let microModel = 20; // Layer 0: fast sensor conjecture
  let mesoModel = 20; // Layer 1: smoothed trend conjecture
  let macroModel = 22; // Layer 2: environmental model conjecture

  const microLR = 0.3;
  const mesoLR = 0.1;
  const macroLR = 0.02;

  const traces: TraceEntry[] = [];

  for (let t = 0; t < readings.length; t++) {
    const reading = readings[t];

    // -- Layer 0 (Micro): Conjectures next reading from local model --
    const microConj = microModel;
    const microErr = reading - microConj;
    microModel += microLR * microErr;

    // -- Layer 1 (Meso): Conjectures smoothed trend from micro evidence --
    const mesoConj = mesoModel;
    const mesoErr = microModel - mesoConj;
    mesoModel += mesoLR * mesoErr;

    // -- Layer 2 (Macro): Conjectures environment from meso evidence --
    const macroConj = macroModel;
    const macroErr = mesoModel - macroConj;
    macroModel += macroLR * macroErr;

    // -- Top-down refinement: macro prediction constrains meso --
    mesoModel = mesoModel * 0.9 + macroModel * 0.1;
    // -- Meso prediction constrains micro --
    microModel = microModel * 0.85 + mesoModel * 0.15;

    traces.push({
      cycle: t + 1,
      reading,
      layers: [
        {
          conjecture: microConj,
          evidence: reading,
          error: microErr,
          updatedConjecture: microModel,
        },
        {
          conjecture: mesoConj,
          evidence: microModel,
          error: mesoErr,
          updatedConjecture: mesoModel,
        },
        {
          conjecture: macroConj,
          evidence: mesoModel,
          error: macroErr,
          updatedConjecture: macroModel,
        },
      ],
      output: macroModel,
    });
  }

  return { traces, readings };
}

// ---------------------------------------------------------------------------
// Code Demo Component
// ---------------------------------------------------------------------------

export function PredictiveLoopCodeDemo() {
  const [result, setResult] = useState<{
    traces: TraceEntry[];
    readings: number[];
  } | null>(null);
  const [visibleCycles, setVisibleCycles] = useState(0);
  const intervalRef = useRef<number | null>(null);

  const handleRun = useCallback(() => {
    const res = runSensorDemo(Date.now() % 1e6);
    setResult(res);
    setVisibleCycles(0);

    // Animate traces appearing one by one
    let count = 0;
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = window.setInterval(() => {
      count++;
      setVisibleCycles(count);
      if (count >= res.traces.length) {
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
              CycleTrace output
            </span>
          </div>

          {/* Mini chart */}
          <div className="px-4 pt-3">
            <MiniChart
              readings={result.readings}
              traces={result.traces}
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
                {result.traces.slice(0, visibleCycles).map((t) => (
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
                      {t.layers[0].updatedConjecture.toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.layers[0].error > 0 ? '+' : ''}
                        {t.layers[0].error.toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right pr-2 text-neural-400">
                      {t.layers[1].updatedConjecture.toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.layers[1].error > 0 ? '+' : ''}
                        {t.layers[1].error.toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right pr-2 text-synapse-400">
                      {t.layers[2].updatedConjecture.toFixed(1)}
                      <span className="text-synapse-500/60 ml-1">
                        ({t.layers[2].error > 0 ? '+' : ''}
                        {t.layers[2].error.toFixed(1)})
                      </span>
                    </td>
                    <td className="text-right text-text-primary">
                      {t.output.toFixed(1)}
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
  traces,
  visibleCycles,
}: {
  readings: number[];
  traces: TraceEntry[];
  visibleCycles: number;
}) {
  const w = 600;
  const h = 120;
  const pad = 20;

  const allVals = [...readings, ...traces.map((t) => t.output)];
  const min = Math.min(...allVals) - 1;
  const max = Math.max(...allVals) + 1;
  const range = max - min || 1;

  const toX = (i: number) => pad + (i / (readings.length - 1)) * (w - 2 * pad);
  const toY = (v: number) => h - pad - ((v - min) / range) * (h - 2 * pad);

  const readingPath = readings
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(v)}`)
    .join(' ');

  const outputPath = traces
    .slice(0, visibleCycles)
    .map(
      (t, i) =>
        `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(t.output)}`,
    )
    .join(' ');

  const microPath = traces
    .slice(0, visibleCycles)
    .map(
      (t, i) =>
        `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(t.layers[0].updatedConjecture)}`,
    )
    .join(' ');

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full max-w-[600px]"
        preserveAspectRatio="xMidYMid meet"
      >
        {/* Grid lines */}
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

        {/* Noisy readings (dots) */}
        <path
          d={readingPath}
          fill="none"
          stroke="var(--color-text-muted)"
          strokeWidth="1"
          strokeDasharray="2,2"
          opacity={0.5}
        />

        {/* Micro layer (fast, jittery) */}
        {visibleCycles > 1 && (
          <path
            d={microPath}
            fill="none"
            stroke="var(--color-axon-500)"
            strokeWidth="1"
            opacity={0.5}
          />
        )}

        {/* Macro output (smooth) */}
        {visibleCycles > 1 && (
          <path
            d={outputPath}
            fill="none"
            stroke="var(--color-neural-400)"
            strokeWidth="2"
          />
        )}

        {/* Legend */}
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
// Source code string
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

const hierarchy = createPredictiveHierarchy([
  createMicroLayer(20),   // Fast: tracks raw sensor noise
  createMesoLayer(20),    // Medium: smooths short-term fluctuations
  createMacroLayer(22),   // Slow: captures environmental baseline
]);

// Feed noisy temperature readings — watch the hierarchy converge.
// KEY INSIGHT: This is NOT curve-fitting. Each layer tests a CONJECTURE
// against EVIDENCE and REVISES its theory. The hierarchy converges on
// an EXPLANATION of the temperature, not just a running average.

const readings = generateNoisyTemperature(22, /* noise */ 4, /* n */ 40);
for (const reading of readings) {
  const trace = hierarchy.processWithTrace(reading);
  // trace.predictions — each layer's conjecture
  // trace.errors      — each layer's refutation signal
  // trace.output      — the hierarchy's best explanation
}`;
