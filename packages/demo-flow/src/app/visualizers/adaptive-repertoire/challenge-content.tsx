import { CodeBlock } from '../../code-block';

// ── Sensor Fusion (primary example) ──────────────────────────────────────────

const TRADITIONAL_CODE = `function estimatePosition(sensors: Sensor[]) {
  // Simple average — all sensors treated equally
  let sumX = 0, sumY = 0;
  for (const s of sensors) {
    sumX += s.reading.x;
    sumY += s.reading.y;
  }
  return { x: sumX / sensors.length, y: sumY / sensors.length };

  // GPS drifts indoors but still counts equally.
  // IMU accumulates drift but never gets downweighted.
  // No way to detect when sensors agree vs. disagree.
  // Adding a new sensor means hoping it helps.
}`;

const REPERTOIRE_CODE = `import {
  createRepertoire,
  hebbianDiversity,
  createHomeostaticRegulator,
  weightedAverageCrossCheck,
} from '@neuro-patterns/core';

const gps = {
  id: 'gps',
  contribute: (input) => ({
    output: gpsReading(input),
    weight: gpsConfidence(input),  // high outdoors, low indoors
    memberId: 'gps',
  }),
};
const imu = {
  id: 'imu',
  contribute: (input) => ({
    output: imuReading(input),
    weight: imuConfidence(input),  // degrades with time
    memberId: 'imu',
  }),
};
// ...wifi, bluetooth, visual odometry

const fuser = createRepertoire({
  members: [gps, imu, wifi, bluetooth, visual],
  aggregator: weightedAverageCrossCheck(),
  diversity: hebbianDiversity({
    potentiationRate: 0.05,
    depressionRate: 0.02,
    coactivation: (a, b) => 1 - dist(a, b) / maxDist,
  }),
  regulator: createHomeostaticRegulator({
    totalWeightBudget: 1.0,
    minimumWeight: 0.02,
    decayRate: 0.95,
  }),
});

const { output, disagreement } = fuser.crossCheck(input);
// disagreement > threshold → "sensors disagree, low confidence"`;

const TRADITIONAL_PROBLEMS = [
  'Equal weight \u2014 GPS counts the same indoors as outdoors; noise poisons the average',
  'No adaptation \u2014 a drifting IMU keeps contributing equally over time',
  'Silent disagreement \u2014 can\u2019t tell when sensors agree vs. contradict',
  'Adding a sensor is a gamble \u2014 a bad sensor drags down the average with no safeguard',
];

const REPERTOIRE_WINS = [
  'Adaptive weights \u2014 Hebbian learning upweights sensors that agree with the consensus',
  'Automatic pruning \u2014 homeostatic regulation zeros out unreliable sensors',
  'Explicit disagreement \u2014 weighted variance tells you when the ensemble is uncertain',
  'Open for extension \u2014 adding a sensor is additive; diversity strategy prevents redundancy',
];

// ── ML Ensemble Predictions (secondary example) ─────────────────────────────

const TRADITIONAL_ML_CODE = `function predict(models: Model[], input: Features) {
  // Simple majority vote
  const votes = models.map(m => m.predict(input));
  return mode(votes);
  // All models vote equally — a 99% accurate model
  // and a 60% model have the same influence.
  // No detection of model agreement/disagreement.
}`;

const REPERTOIRE_ML_CODE = `const ensemble = createRepertoire({
  members: models.map(m => ({
    id: m.name,
    contribute: (input) => ({
      output: m.predict(input),
      weight: m.recentAccuracy,
      memberId: m.name,
    }),
  })),
  aggregator: majorityCrossCheck(),
  diversity: hebbianDiversity({ ... }),
  regulator: createHomeostaticRegulator({ ... }),
});
// Weights adapt per-domain. Disagreement flags
// inputs where the ensemble is least reliable.`;

// ── Shared ───────────────────────────────────────────────────────────────────

const DX_METRICS = [
  { label: 'Weighting', before: 'equal / manual', after: 'learned' },
  { label: 'Failure Mode', before: 'silent drift', after: 'pruning + alert' },
  { label: 'Uncertainty', before: 'none', after: 'disagreement metric' },
];

const PATTERN_MAP = [
  {
    role: 'Member',
    fusion: 'Each sensor (GPS, IMU, WiFi\u2026)',
    ml: 'Each ML model',
  },
  {
    role: 'Weight',
    fusion: 'Learned sensor reliability',
    ml: 'Recent accuracy score',
  },
  {
    role: 'Aggregator',
    fusion: 'Weighted average of positions',
    ml: 'Weighted majority vote',
  },
  {
    role: 'Diversity',
    fusion: 'Hebbian co-activation learning',
    ml: 'BCM rule on model agreement',
  },
  {
    role: 'Regulator',
    fusion: 'Homeostatic pruning of bad sensors',
    ml: 'Weight budget prevents model dominance',
  },
];

// ── Component ────────────────────────────────────────────────────────────────

export function ChallengeContent() {
  return (
    <div className="space-y-6">
      {/* Challenge header */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[9px] font-bold uppercase tracking-widest text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
            Daily Challenge
          </span>
          <span className="text-[9px] text-slate-600 font-mono">
            #42 &middot; Intermediate
          </span>
        </div>
        <h3 className="text-base font-semibold tracking-tight mb-1.5">
          Multi-Sensor Position Fusion
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Build a position estimator that fuses GPS, IMU, WiFi, and visual
          odometry. Each sensor is biased differently &mdash; GPS drifts
          indoors, IMU accumulates error over time. The fused estimate should
          outperform any individual sensor, and the system should detect when
          it&apos;s uncertain.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {[
            'error cancellation',
            'adaptive weights',
            'diversity maintenance',
            'uncertainty detection',
          ].map((tag) => (
            <span
              key={tag}
              className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* ── Primary Example: Sensor Fusion ── */}

      {/* Traditional approach */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; Simple Average
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            sensor-fusion.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {TRADITIONAL_PROBLEMS.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-red-400/50 text-[10px] mt-px shrink-0">
                &times;
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {p}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Repertoire approach */}
      <div className="rounded-lg border border-blue-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-blue-500/5 border-b border-blue-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            <span className="text-[11px] font-medium text-blue-400">
              Adaptive Repertoire &mdash; Population Coding
            </span>
          </div>
          <span className="text-[10px] font-mono text-blue-400/50">
            position-fuser.ts
          </span>
        </div>
        <CodeBlock code={REPERTOIRE_CODE} />
        <div className="px-4 py-3 border-t border-blue-500/10 bg-blue-500/[0.02] space-y-1.5">
          {REPERTOIRE_WINS.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-emerald-400/60 text-[10px] mt-px shrink-0">
                &#10003;
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {w}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Secondary Example: ML Ensemble ── */}

      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="px-4 py-2.5 bg-slate-800/30 border-b border-slate-700/20">
          <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
            Also applies to: ML Ensemble Predictions
          </span>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">
            Multiple ML models vote on each prediction. Traditional: equal
            majority vote. Repertoire: weights adapt to per-domain accuracy,
            and disagreement flags unreliable inputs.
          </p>
        </div>
        <div className="grid grid-cols-2 divide-x divide-slate-700/20">
          <div>
            <div className="px-3 py-1.5 bg-slate-800/20 border-b border-slate-700/20">
              <span className="text-[9px] font-medium text-slate-500">
                Simple Majority Vote
              </span>
            </div>
            <CodeBlock code={TRADITIONAL_ML_CODE} />
          </div>
          <div>
            <div className="px-3 py-1.5 bg-blue-500/5 border-b border-blue-500/10">
              <span className="text-[9px] font-medium text-blue-400/70">
                Adaptive Repertoire
              </span>
            </div>
            <CodeBlock code={REPERTOIRE_ML_CODE} />
          </div>
        </div>
      </div>

      {/* DX Comparison */}
      <div>
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          DX Comparison
        </span>
        <div className="grid grid-cols-3 gap-3">
          {DX_METRICS.map((m, i) => (
            <div
              key={i}
              className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-3"
            >
              <div className="text-[9px] font-medium uppercase tracking-wider text-slate-500 mb-1.5">
                {m.label}
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[11px] text-slate-600 line-through">
                  {m.before}
                </span>
                <span className="text-[10px] text-slate-600">&rarr;</span>
                <span className="text-[12px] font-medium text-emerald-400">
                  {m.after}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Key insight */}
      <div className="rounded-lg border border-blue-500/15 bg-blue-500/5 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-blue-400/60 mb-1.5 block">
          Key Insight
        </span>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          A simple average treats every source as equally trustworthy. The
          Adaptive Repertoire treats reliability as{' '}
          <strong className="text-slate-300">
            something to be learned, not assumed
          </strong>
          . Hebbian co-activation strengthens sensors that agree with the
          consensus. Homeostatic regulation prevents any single sensor from
          dominating. And when diversity collapses &mdash; all sensors
          biased the same way &mdash; the ensemble degenerates to a{' '}
          <em>Potemkin Ensemble</em>: many voices, one opinion, no error
          cancellation. Diversity isn&apos;t a nice-to-have; it&apos;s{' '}
          <strong className="text-slate-300">load-bearing</strong>.
        </p>
      </div>

      {/* Pattern mapping */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div
              key={i}
              className="grid grid-cols-[70px_1fr_1fr] gap-3 items-center"
            >
              <span className="text-[10px] font-mono text-blue-400/70 text-right">
                {m.role}
              </span>
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.fusion}
              </span>
              <span className="text-[11px] text-slate-500 leading-snug">
                {m.ml}
              </span>
            </div>
          ))}
          <div className="grid grid-cols-[70px_1fr_1fr] gap-3 pt-1 border-t border-slate-700/20">
            <span />
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              Sensor Fusion
            </span>
            <span className="text-[9px] text-slate-600 uppercase tracking-wider">
              ML Ensemble
            </span>
          </div>
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the{' '}
          <strong className="text-slate-400">Simulation</strong> tab and toggle
          diversity OFF to watch the Potemkin collapse in real time &mdash;
          biases converge, error cancellation vanishes, and the ensemble
          becomes no better than a single sensor.
        </p>
      </div>
    </div>
  );
}
