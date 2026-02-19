import { CodeBlock } from '../../code-block';

const TRADITIONAL_CODE = `function predictPosition(history: Vec2[]) {
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  return {
    x: last.x + (last.x - prev.x),  // assume constant velocity
    y: last.y + (last.y - prev.y),
    // Fails on curves, accelerations, direction changes
    // No concept of "how surprised am I?"
    // Tuning smoothing factors is guesswork
  };
}`;

const PREDICTIVE_CODE = `import { createPredictiveHierarchy } from '@neuro-patterns/core';

const tracker = createPredictiveHierarchy({
  layers: [
    {
      // Position: where will the dot be?
      predict: prev => prev.pos + prev.vel * dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.pos += error * 0.2; }
    },
    {
      // Velocity: how is it moving?
      predict: pos => pos.delta / dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.vel += error * 0.15; }
    },
    {
      // Acceleration: is the motion changing?
      predict: vel => vel.delta / dt,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.accel += error * 0.1; }
    },
    {
      // Trajectory: what's the overall shape?
      predict: accel => accel.curvature,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.shape += error * 0.05; }
    },
  ],
});`;

const TRADITIONAL_PROBLEMS = [
  'Only linear \u2014 assumes constant velocity, fails on any curve',
  "No surprise detection \u2014 can't tell you when predictions go wrong",
  'Tuning nightmare \u2014 smoothing factors are guesswork, brittle per game',
  'No abstraction \u2014 speed, acceleration, trajectory all conflated',
];

const PREDICTIVE_WINS = [
  'Adapts to any motion \u2014 circles, zigzags, acceleration curves learned automatically',
  'Built-in surprise \u2014 each layer reports how wrong it was, per frame',
  'Zero config \u2014 no smoothing factors; learning rates are the only knobs',
  'Layered abstraction \u2014 test position prediction independently from velocity tracking',
];

const DX_METRICS = [
  { label: 'Curve Accuracy', before: 'linear only', after: 'any shape' },
  {
    label: 'Config Params',
    before: 'smoothing factors',
    after: 'zero (learns)',
  },
  { label: 'Surprise Detection', before: 'none', after: 'per layer' },
];

const PATTERN_MAP = [
  {
    layer: 'Position',
    brain: 'V1 simple cells',
    desc: 'Raw sensory input \u2192 where is the dot?',
  },
  {
    layer: 'Velocity',
    brain: 'MT / V5',
    desc: 'Motion extraction \u2192 speed and direction',
  },
  {
    layer: 'Acceleration',
    brain: 'MST',
    desc: 'Motion change detection \u2192 is it turning?',
  },
  {
    layer: 'Trajectory',
    brain: 'Parietal cortex',
    desc: 'Shape recognition \u2192 circle vs zigzag',
  },
];

export function ChallengeContent() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-[9px] font-bold uppercase tracking-widest text-amber-400/80 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
            Daily Challenge
          </span>
          <span className="text-[9px] text-slate-600 font-mono">
            #17 &middot; Intermediate
          </span>
        </div>
        <h3 className="text-base font-semibold tracking-tight mb-1.5">
          Trajectory Prediction
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Your game engine tracks player movement for prediction (hit detection,
          animation blending, network interpolation). Build a tracker that
          adapts to any movement pattern without hardcoded physics rules.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {['adaptive', 'hierarchical', 'zero-config', 'per-layer testing'].map(
            (tag) => (
              <span
                key={tag}
                className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
              >
                {tag}
              </span>
            ),
          )}
        </div>
      </div>

      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; Linear Interpolation
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            predict.ts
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

      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Predictive Loop &mdash; Hierarchical Error Correction
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            tracker.ts
          </span>
        </div>
        <CodeBlock code={PREDICTIVE_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {PREDICTIVE_WINS.map((w, i) => (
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

      <div className="rounded-lg border border-violet-500/15 bg-violet-500/5 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/60 mb-1.5 block">
          Key Insight
        </span>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          The same principle the visual cortex uses to track a moving object:
          <strong className="text-slate-300">
            {' '}
            predict &rarr; compare &rarr; learn
          </strong>
          . Your tracker doesn&apos;t interpolate from history &mdash; it{' '}
          <em>models</em> the motion at multiple abstraction levels. Only
          genuine surprise (a turn, a stop) propagates upward as error.
        </p>
      </div>

      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-violet-400/70 w-20 text-right shrink-0">
                {m.layer}
              </span>
              <span className="text-[9px] text-slate-600 w-20 shrink-0">
                {m.brain}
              </span>
              <div className="h-px flex-1 bg-slate-700/30" />
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.desc}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the <strong className="text-slate-400">Simulation</strong>{' '}
          tab to see these same four layers tracking a moving dot &mdash; watch
          the prediction ghost converge on the actual position, then diverge
          when the motion pattern changes.
        </p>
      </div>
    </div>
  );
}
