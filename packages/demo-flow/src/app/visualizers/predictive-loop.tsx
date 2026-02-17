import { useState, useRef, useEffect } from 'react';
import { Controls } from '../controls';
import { CodeBlock } from '../code-block';
import { useSimulation } from '../use-simulation';

interface Layer {
  prediction: number;
  error: number;
}

type Phase = 'predict' | 'compare' | 'update';

interface LogEntry {
  time: string;
  level: 'ERR' | 'WRN' | 'INF';
  message: string;
}

interface Decision {
  time: string;
  type: 'suppressed' | 'alert';
  detail: string;
  /** The log entry that was being processed when this decision was made. */
  log: LogEntry;
}

interface State {
  layers: Layer[];
  input: number;
  prevInput: number;
  phase: Phase;
  surpriseHistory: number[];
  totalSurprise: number;
  prevTotalSurprise: number;
  cycleCount: number;
  time: number;
  logStream: LogEntry[];
  decisions: Decision[];
}

const LAYER_NAMES = ['Rate', 'Trend', 'Anomaly', 'Action'];
const LAYER_DESCRIPTIONS = [
  'errors/min (raw count)',
  'drift + seasonality',
  'deploy? outage? noise?',
  'alert vs suppress',
];
const LEARNING_RATE = 0.2;
const ALERT_THRESHOLD = 38;

// ---------------------------------------------------------------------------
// Log message pools
// ---------------------------------------------------------------------------
const ERR_MSGS = [
  'Connection timeout on /api/users',
  'Failed to parse response from payment-svc',
  'Query exceeded 5s limit on orders_db',
  'Redis ECONNREFUSED on port 6379',
  'OOM in worker-pool-3 (heap: 1.9GB)',
  'TLS handshake failed with auth-upstream',
  'NullRef in OrderService.process()',
  'Rate limit hit for 10.0.3.42',
  'Socket hang up on /api/orders/bulk',
  'ETIMEDOUT connecting to cache-cluster-02',
  'Unhandled rejection in PaymentWorker',
  'SSL certificate expired for cdn.assets.io',
  '503 from inventory-svc on GET /stock',
  'Deadlock detected on transactions table',
  'Max retries exceeded for email-queue',
  'CORS preflight failed for /api/v2/auth',
  'gRPC deadline exceeded on UserService.Get',
  'JSON parse error at position 1482',
  'Circuit breaker OPEN for recommendation-svc',
  'Kafka consumer lag >10k on events-topic',
];
const WRN_MSGS = [
  'Memory at 87% on node-2',
  'p99 latency >2s on /checkout',
  'Disk at 91% on vol-data-03',
  'Conn pool near capacity (48/50)',
  'GC pause 230ms in main thread',
  'CPU throttled on pod checkout-7f4b2',
  'DNS resolution slow (>500ms) for auth.internal',
  'JWT token refresh taking >1s for batch clients',
  'Replication lag 3.2s on replica-east-2',
  'Thread pool saturation at 94% on gateway',
  'Swap usage detected on node-5 (128MB)',
  'Certificate renewal due in 72h for *.api.prod',
  'Slow query: SELECT * FROM audit_log (4.8s)',
  'WebSocket reconnect rate elevated (12/min)',
];
const INF_MSGS = [
  'Deploy v2.4.1 rolling out',
  'Health check OK all nodes',
  'Autoscaled to 8 replicas',
  'Cache warm-up complete (340ms)',
  'Config reload applied (feature-flags v47)',
  'Backup snapshot completed for orders_db',
  'Rate limiter reset for tenant acme-corp',
  'Migration 0042_add_index applied in 1.2s',
  'Blue/green swap complete: green is live',
  'Log rotation triggered (compressed 2.4GB)',
  'New node node-9 joined cluster',
  'Cron job billing-reconcile finished (0 errors)',
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatTime(cycle: number): string {
  const totalSec = 50400 + cycle * 3; // start at 14:00:00
  const h = Math.floor(totalSec / 3600) % 24;
  const m = Math.floor(totalSec / 60) % 60;
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Map internal 0-100 value to a display rate (errors/min). */
function toRate(v: number): number {
  return Math.round(2 + (v / 100) * 58);
}

// ---------------------------------------------------------------------------
// Narrative: WHAT is happening
// ---------------------------------------------------------------------------
function getWhat(s: State): string {
  const { cycleCount, totalSurprise, prevTotalSurprise, input, prevInput } = s;

  if (cycleCount < 1)
    return 'Log events begin arriving. The monitor has no baseline yet \u2014 every error rate is unexpected.';

  const shift = Math.abs(input - prevInput);
  const rising = totalSurprise > prevTotalSurprise + 8;

  if (rising && shift > 15)
    return `Error rate jumped to ${toRate(input)}/min. The model expected steady traffic \u2014 this spike is genuinely surprising.`;
  if (rising)
    return `Error rate shifted to ${toRate(input)}/min. The monitor\u2019s model predicted a different trend.`;
  if (totalSurprise < 10)
    return `Steady at ~${toRate(input)}/min. The model has learned this rhythm \u2014 predictions match reality before events arrive.`;
  if (totalSurprise < 20)
    return `Rate at ${toRate(input)}/min. The monitor is refining its baseline as traffic evolves.`;
  return `Rate at ${toRate(input)}/min. Each cycle brings the model closer to the true traffic pattern.`;
}

// ---------------------------------------------------------------------------
// Narrative: WHY is the system doing this
// ---------------------------------------------------------------------------
function getWhy(s: State): string {
  const { phase, totalSurprise, cycleCount } = s;

  if (phase === 'predict') {
    if (cycleCount < 1)
      return 'Building initial baseline. Even a rough expectation lets the system distinguish normal from abnormal on the very next cycle.';
    if (totalSurprise < 10)
      return 'The payoff: predictions suppress noise before it reaches your pager. Only genuine surprises propagate upward.';
    return 'Each layer tells the one below what to expect. If the prediction is right, no alert is needed \u2014 saving your attention for real incidents.';
  }

  if (phase === 'compare') {
    if (totalSurprise > 30)
      return 'Large mismatch. This IS the mechanism \u2014 the error signal tells the monitor something genuinely unexpected happened. Only errors propagate; correct predictions stay silent.';
    if (totalSurprise < 10)
      return 'Tiny residuals. Most of the signal is suppressed because the model already predicted it. Only what the model got wrong reaches the alert layer.';
    return 'Bottom-up signals carry ONLY the residual \u2014 the part of reality the model didn\u2019t predict. This is how the hierarchy compresses thousands of events into a few meaningful signals.';
  }

  // update
  if (totalSurprise > 30)
    return 'Large errors force fast adaptation. The model must restructure quickly or the next spike will also be missed.';
  if (totalSurprise < 10)
    return 'Micro-adjustments. The model is already good, so learning slows \u2014 stability is now more valuable than responsiveness.';
  return 'Each layer corrects itself in proportion to its error. The learning rate trades off between adapting quickly and staying stable.';
}

// ---------------------------------------------------------------------------
// Narrative: HOW is it better now
// ---------------------------------------------------------------------------
function getImprovement(s: State): string {
  const { surpriseHistory, totalSurprise, prevTotalSurprise, cycleCount } = s;

  if (cycleCount < 2) return '';

  const delta = prevTotalSurprise - totalSurprise;
  const pct =
    prevTotalSurprise > 1
      ? Math.abs(delta / prevTotalSurprise) * 100
      : 0;

  if (delta > 8)
    return `Surprise dropped ${pct.toFixed(0)}% this cycle. The model is absorbing the traffic pattern.`;
  if (delta > 2)
    return `Modest improvement (\u2212${pct.toFixed(0)}%). The baseline approaches steady-state for current traffic.`;
  if (delta < -8)
    return 'Surprise spiked \u2014 traffic changed. This disruption IS the pattern detecting anomalies; re-learning follows.';
  if (delta < -2)
    return 'Slight increase in surprise. Traffic is drifting from the learned baseline.';

  if (surpriseHistory.length > 6) {
    const early =
      surpriseHistory.slice(0, 3).reduce((a, b) => a + b, 0) / 3;
    const late =
      surpriseHistory.slice(-3).reduce((a, b) => a + b, 0) / 3;
    if (late < early * 0.5)
      return 'Overall surprise has halved since start. The monitor now predicts this traffic pattern far better than its initial baseline.';
  }

  return `Stable tracking. The model maintains baseline with minimal correction (surprise: ${totalSurprise.toFixed(1)}).`;
}

// ---------------------------------------------------------------------------
// Phase badge metadata
// ---------------------------------------------------------------------------
const PHASE_META: Record<
  Phase,
  { label: string; badge: string; mechanism: string }
> = {
  predict: {
    label: 'PREDICT',
    badge: 'bg-violet-500/15 border-violet-500/30 text-violet-400',
    mechanism: 'Each layer predicts what the layer below will report.',
  },
  compare: {
    label: 'COMPARE',
    badge: 'bg-red-500/15 border-red-500/30 text-red-400',
    mechanism: 'Prediction errors computed and propagated upward.',
  },
  update: {
    label: 'UPDATE',
    badge: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400',
    mechanism: 'Models adjusted; alert decision emitted.',
  },
};

// ---------------------------------------------------------------------------
// Challenge tab: data & component
// ---------------------------------------------------------------------------

const TRADITIONAL_CODE = `const RULES = [
  { pattern: /ERROR/,   threshold: 10, window: '1m' },
  { pattern: /timeout/, threshold: 5,  window: '1m' },
  { pattern: /OOM/,     threshold: 1,  window: '5m' },
];

function processLog(entry: LogEntry) {
  for (const rule of RULES) {
    if (rule.pattern.test(entry.message)) {
      counters[rule.pattern.source]++;
      if (counters[rule.pattern.source] >= rule.threshold) {
        fireAlert(\`\${rule.pattern} exceeded threshold\`);
        // Same alert fires 100x during an incident
        // No context: WHY is this happening?
        // Doesn't adapt to deploy-day spikes
      }
    }
  }
}`;

const PREDICTIVE_CODE = `import { createPredictiveHierarchy } from '@neuro-patterns/core';

const monitor = createPredictiveHierarchy({
  layers: [
    // Sensory: raw log line \u2192 error count per second
    { predict: prev => prev.rollingMean,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.mean += error * 0.15; } },

    // Feature: error rate \u2192 trend + seasonality
    { predict: rate => rate.trend + rate.seasonal,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.trend += error * 0.15; } },

    // Object: features \u2192 anomaly classification
    { predict: feat => feat.expectedProfile,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.profile += error * 0.15; } },

    // Context: anomaly \u2192 should we alert?
    { predict: anom => anom.severity,
      computeError: (predicted, actual) => actual - predicted,
      update(error) { this.threshold += error * 0.15; } },
  ],
});

function processLog(entry: LogEntry) {
  const result = monitor.process(entry);

  // Alert ONLY when the top layer is surprised
  if (Math.abs(result.error) > monitor.adaptiveThreshold) {
    fireAlert({
      message: entry.message,
      context: result.predictionTrace,
      // "rate layer expected 12/min, saw 847/min"
      // "feature layer: spike doesn't match deploy pattern"
      // Self-documenting. Adaptive. Testable per layer.
    });
  }
}`;

const TRADITIONAL_PROBLEMS = [
  'Alert fatigue \u2014 same alert fires hundreds of times per incident',
  'Threshold guessing \u2014 "10 errors/min" is arbitrary; you tune by trial and error',
  'No context \u2014 "ERROR exceeded threshold" tells you nothing about why',
  'Brittle \u2014 a new feature doubles the normal error rate and you get false alarms until you retune',
];

const PREDICTIVE_WINS = [
  'Self-tuning \u2014 no manual thresholds; the model learns what "normal" looks like',
  'Contextual \u2014 each layer explains what it expected vs. what it saw',
  'Adaptive \u2014 deploy spikes, traffic surges, seasonal drift absorbed automatically',
  'Testable \u2014 mock a single layer, verify its predict/computeError/update in isolation',
];

const DX_METRICS = [
  { label: 'False Alerts', before: '~100/day', after: '~2/day' },
  { label: 'Config Time', before: 'hours tuning', after: 'zero' },
  { label: 'Debug Info', before: '"threshold hit"', after: 'per-layer trace' },
];

const PATTERN_MAP = [
  { layer: 'Rate', desc: 'Raw log lines \u2192 error rate per second' },
  { layer: 'Trend', desc: 'Error rate \u2192 trend + seasonality decomposition' },
  { layer: 'Anomaly', desc: 'Features \u2192 anomaly classification (deploy? outage? noise?)' },
  { layer: 'Action', desc: 'Anomaly \u2192 alert decision (severity vs adaptive threshold)' },
];

function ChallengeContent() {
  return (
    <div className="space-y-6">
      {/* Challenge header */}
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
          Smart Error Monitor
        </h3>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          Your production app emits ~2,000 log events per minute. Build a
          monitoring system that detects genuine anomalies and alerts only
          when something truly unexpected happens &mdash; without manual
          threshold configuration.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          {['auto-tuning', 'hierarchical', 'contextual alerts', 'zero-config'].map(tag => (
            <span
              key={tag}
              className="text-[9px] text-slate-500 bg-slate-800/60 px-1.5 py-0.5 rounded border border-slate-700/30"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Traditional approach — card */}
      <div className="rounded-lg border border-slate-700/40 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/20">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-slate-500" />
            <span className="text-[11px] font-medium text-slate-400">
              Typical &mdash; Static Thresholds
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-600">
            monitor.ts
          </span>
        </div>
        <CodeBlock code={TRADITIONAL_CODE} />
        <div className="px-4 py-3 border-t border-slate-700/20 bg-slate-900/30 space-y-1.5">
          {TRADITIONAL_PROBLEMS.map((p, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-red-400/50 text-[10px] mt-px shrink-0">&times;</span>
              <span className="text-[11px] text-slate-500 leading-snug">{p}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Predictive Loop approach — card */}
      <div className="rounded-lg border border-violet-500/20 overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2 bg-violet-500/5 border-b border-violet-500/10">
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-violet-500" />
            <span className="text-[11px] font-medium text-violet-400">
              Predictive Loop &mdash; Hierarchical Error Correction
            </span>
          </div>
          <span className="text-[10px] font-mono text-violet-400/50">
            predictive-monitor.ts
          </span>
        </div>
        <CodeBlock code={PREDICTIVE_CODE} />
        <div className="px-4 py-3 border-t border-violet-500/10 bg-violet-500/[0.02] space-y-1.5">
          {PREDICTIVE_WINS.map((w, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="text-emerald-400/60 text-[10px] mt-px shrink-0">&#10003;</span>
              <span className="text-[11px] text-slate-400 leading-snug">{w}</span>
            </div>
          ))}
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
      <div className="rounded-lg border border-violet-500/15 bg-violet-500/5 px-4 py-3">
        <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/60 mb-1.5 block">
          Key Insight
        </span>
        <p className="text-[12px] text-slate-400 leading-relaxed">
          The same principle the visual cortex uses to track a moving light:
          <strong className="text-slate-300"> predict &rarr; compare &rarr; learn</strong>.
          Your monitor doesn&apos;t watch for <em>known</em> errors &mdash; it watches
          for <em>surprise</em>. Anything the model already predicted gets
          suppressed. Only the genuinely unexpected propagates up as an alert.
        </p>
      </div>

      {/* Pattern mapping */}
      <div className="rounded-lg border border-slate-700/40 bg-slate-800/20 p-4">
        <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 mb-3 block">
          How It Maps to the Pattern
        </span>
        <div className="space-y-2.5">
          {PATTERN_MAP.map((m, i) => (
            <div key={i} className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-violet-400/70 w-16 text-right shrink-0">
                {m.layer}
              </span>
              <div className="h-px flex-1 bg-slate-700/30" />
              <span className="text-[11px] text-slate-400 leading-snug">
                {m.desc}
              </span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500 mt-3.5 leading-relaxed">
          Switch to the{' '}
          <strong className="text-slate-400">Simulation</strong> tab to see
          these same four layers processing a live error stream &mdash; watch
          how logs flood in on the left while only genuine alerts emerge on
          the right.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Log generation helpers
// ---------------------------------------------------------------------------
function generateLogs(rate: number, time: string): LogEntry[] {
  const count = Math.max(1, Math.round(rate / 20));
  const logs: LogEntry[] = [];
  for (let i = 0; i < count; i++) {
    const roll = Math.random();
    if (rate > 65) {
      // high error rate — mostly errors
      logs.push({
        time,
        level: roll < 0.75 ? 'ERR' : roll < 0.9 ? 'WRN' : 'INF',
        message: roll < 0.75 ? pick(ERR_MSGS) : roll < 0.9 ? pick(WRN_MSGS) : pick(INF_MSGS),
      });
    } else if (rate > 35) {
      // medium — mixed
      logs.push({
        time,
        level: roll < 0.4 ? 'ERR' : roll < 0.7 ? 'WRN' : 'INF',
        message: roll < 0.4 ? pick(ERR_MSGS) : roll < 0.7 ? pick(WRN_MSGS) : pick(INF_MSGS),
      });
    } else {
      // low — mostly info
      logs.push({
        time,
        level: roll < 0.15 ? 'ERR' : roll < 0.4 ? 'WRN' : 'INF',
        message: roll < 0.15 ? pick(ERR_MSGS) : roll < 0.4 ? pick(WRN_MSGS) : pick(INF_MSGS),
      });
    }
  }
  return logs;
}

/** Pick the most relevant log for a decision.
 *  Alerts → most recent ERR, fallback to WRN, then any.
 *  Suppressed → most recent entry (whatever level).
 */
function pickLog(
  stream: LogEntry[],
  preferSevere: boolean,
  fallbackTime: string,
): LogEntry {
  if (stream.length === 0)
    return { time: fallbackTime, level: 'INF', message: '(no events)' };
  if (!preferSevere) return stream[stream.length - 1];

  // Walk backwards looking for the highest-severity recent entry
  for (let i = stream.length - 1; i >= Math.max(0, stream.length - 6); i--) {
    if (stream[i].level === 'ERR') return stream[i];
  }
  for (let i = stream.length - 1; i >= Math.max(0, stream.length - 6); i--) {
    if (stream[i].level === 'WRN') return stream[i];
  }
  return stream[stream.length - 1];
}

function generateDecision(
  s: State,
  time: string,
): Decision {
  const { layers, totalSurprise, input, logStream } = s;

  if (totalSurprise > ALERT_THRESHOLD) {
    // Find the layer with the largest error
    let worstIdx = 0;
    let worstErr = 0;
    layers.forEach((l, i) => {
      if (Math.abs(l.error) > worstErr) {
        worstErr = Math.abs(l.error);
        worstIdx = i;
      }
    });
    const layer = LAYER_NAMES[worstIdx].toLowerCase();
    const expected = layers[worstIdx].prediction;
    const actual = worstIdx === 0 ? input : layers[worstIdx - 1].prediction;
    return {
      time,
      type: 'alert',
      log: pickLog(logStream, true, time),
      detail: `${layer}: expected ${toRate(expected)}/min, saw ${toRate(actual)}/min`,
    };
  }
  return {
    time,
    type: 'suppressed',
    log: pickLog(logStream, false, time),
    detail: `predicted (surprise: ${totalSurprise.toFixed(1)})`,
  };
}

// ---------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------
function init(): State {
  return {
    layers: Array.from({ length: 4 }, () => ({ prediction: 50, error: 0 })),
    input: 50,
    prevInput: 50,
    phase: 'predict',
    surpriseHistory: [],
    totalSurprise: 0,
    prevTotalSurprise: 0,
    cycleCount: 0,
    time: 0,
    logStream: [],
    decisions: [],
  };
}

function step(s: State): State {
  const time = s.time + 1;

  if (s.phase === 'predict') {
    const input = Math.max(
      5,
      Math.min(
        95,
        50 + 30 * Math.sin(s.cycleCount * 0.15) + (Math.random() - 0.5) * 10,
      ),
    );

    const layers = s.layers.map((layer, i) => {
      const actual = i === 0 ? input : s.layers[i - 1].prediction;
      const error = actual - layer.prediction;
      return { prediction: layer.prediction, error };
    });

    const totalSurprise = layers.reduce(
      (sum, l) => sum + Math.abs(l.error),
      0,
    );

    // Generate new log events
    const ts = formatTime(s.cycleCount);
    const newLogs = generateLogs(input, ts);
    const logStream = [...s.logStream, ...newLogs].slice(-20);

    return {
      ...s,
      layers,
      prevInput: s.input,
      input,
      phase: 'compare',
      totalSurprise,
      logStream,
      time,
    };
  }

  if (s.phase === 'compare') {
    const layers = s.layers.map((layer) => ({
      prediction: Math.max(
        0,
        Math.min(100, layer.prediction + layer.error * LEARNING_RATE),
      ),
      error: layer.error,
    }));

    return { ...s, layers, phase: 'update', time };
  }

  // update → predict: emit decision
  const ts = formatTime(s.cycleCount);
  const decision = generateDecision(s, ts);
  const decisions = [...s.decisions, decision].slice(-12);
  const surpriseHistory = [...s.surpriseHistory, s.totalSurprise].slice(-30);

  return {
    ...s,
    phase: 'predict',
    surpriseHistory,
    prevTotalSurprise: s.totalSurprise,
    cycleCount: s.cycleCount + 1,
    decisions,
    time,
  };
}

// ---------------------------------------------------------------------------
// Auto-scroll hook
// ---------------------------------------------------------------------------
function useAutoScroll(dep: number) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) {
      ref.current.scrollTop = ref.current.scrollHeight;
    }
  }, [dep]);
  return ref;
}

const LEVEL_STYLE: Record<LogEntry['level'], string> = {
  ERR: 'text-red-400/70',
  WRN: 'text-amber-400/60',
  INF: 'text-slate-500',
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export function PredictiveLoopViz() {
  const sim = useSimulation(init, step, 500);
  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );
  const { layers, input, phase, surpriseHistory, totalSurprise } = sim.state;
  const phaseMeta = PHASE_META[phase];
  const maxSurprise = Math.max(...surpriseHistory, 1);
  const improvement = getImprovement(sim.state);
  const logRef = useAutoScroll(sim.state.logStream.length);
  const decRef = useAutoScroll(sim.state.decisions.length);

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-violet-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Sensory Processing
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">Predictive Loop</h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Scenario: monitoring production error logs in real-time.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-5 border-b border-slate-800/60">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'simulation'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          Simulation
        </button>
        <button
          onClick={() => setActiveTab('challenge')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'challenge'
              ? 'text-violet-400 border-b-2 border-violet-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          In Practice
        </button>
      </div>

      {/* ── Simulation tab ── */}
      {activeTab === 'simulation' && (
        <>
          {/* ── Narrative panel: What / Why / How ── */}
          <div className="mb-5 rounded-lg border border-slate-700/40 bg-slate-800/20 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500 shrink-0">
                  What
                </span>
                <p className="text-[12px] text-slate-300 leading-snug">
                  {getWhat(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2.5 border-b border-slate-700/20">
              <div className="flex items-baseline gap-2">
                <span className="text-[9px] font-bold uppercase tracking-widest text-violet-400/70 shrink-0">
                  Why
                </span>
                <p className="text-[12px] text-slate-400 leading-snug">
                  {getWhy(sim.state)}
                </p>
              </div>
            </div>
            <div className="px-4 py-2 flex items-center gap-2">
              <span
                className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${phaseMeta.badge}`}
              >
                {phaseMeta.label}
              </span>
              <span className="text-[11px] text-slate-500">
                {phaseMeta.mechanism}
              </span>
            </div>
          </div>

          {/* ── Layer visualization ── */}
          <div className="space-y-1">
            {[...layers].reverse().map((layer, ri) => {
              const idx = layers.length - 1 - ri;
              const errAbs = Math.min(Math.abs(layer.error), 50);
              const isPositive = layer.error >= 0;
              const hasError = phase !== 'predict' || sim.state.cycleCount > 0;
              const barOpacity =
                phase === 'predict' ? 0.55 : phase === 'update' ? 0.65 : 0.45;
              const errorVisible = phase === 'compare' || phase === 'update';

              return (
                <div key={idx}>
                  <div className="flex items-center gap-3">
                    <div className="w-16 text-right">
                      <div className="text-[11px] text-slate-400 font-mono leading-none">
                        {LAYER_NAMES[idx]}
                      </div>
                      <div className="text-[8px] text-slate-600 leading-tight">
                        {LAYER_DESCRIPTIONS[idx]}
                      </div>
                    </div>

                    <div className="flex-1 relative h-8 bg-slate-800/50 rounded overflow-hidden">
                      <div
                        className="absolute inset-y-0 left-0 rounded bar-transition"
                        style={{
                          width: `${layer.prediction}%`,
                          backgroundColor: `rgba(139, 92, 246, ${barOpacity})`,
                        }}
                      />
                      {errorVisible && hasError && errAbs > 0.5 && (
                        <div
                          className="absolute inset-y-0 rounded bar-transition"
                          style={{
                            left: isPositive
                              ? `${layer.prediction}%`
                              : `${Math.max(0, layer.prediction - errAbs)}%`,
                            width: `${errAbs}%`,
                            backgroundColor: isPositive
                              ? 'rgba(239, 68, 68, 0.35)'
                              : 'rgba(16, 185, 129, 0.35)',
                          }}
                        />
                      )}
                      <div className="absolute inset-0 flex items-center px-2">
                        <span className="text-[10px] text-white/60 font-mono">
                          {layer.prediction.toFixed(1)}
                        </span>
                      </div>
                    </div>

                    <div className="w-16 text-right">
                      {errorVisible && hasError ? (
                        <span
                          className={`text-[11px] font-mono bar-transition ${
                            isPositive ? 'text-red-400/80' : 'text-emerald-400/80'
                          }`}
                        >
                          {isPositive ? '+' : ''}
                          {layer.error.toFixed(1)}
                        </span>
                      ) : (
                        <span className="text-[11px] font-mono text-slate-600">
                          &mdash;
                        </span>
                      )}
                    </div>
                  </div>

                  {ri < layers.length - 1 && (
                    <div className="flex items-center gap-3 my-0.5">
                      <div className="w-16" />
                      <div className="flex-1 flex justify-center gap-6 text-[9px]">
                        {phase === 'predict' && (
                          <span className="text-violet-400/60">
                            &#9660; predictions flow down
                          </span>
                        )}
                        {phase === 'compare' && (
                          <span className="text-red-400/60">
                            &#9650; errors flow up
                          </span>
                        )}
                        {phase === 'update' && (
                          <span className="text-emerald-400/50">
                            &#9679; adjusting models
                          </span>
                        )}
                      </div>
                      <div className="w-16" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ── Error Rate (input) ── */}
          <div className="mt-3 pt-3 border-t border-slate-800/40">
            <div className="flex items-center gap-3">
              <div className="w-16 text-right">
                <div className="text-[11px] text-slate-500 font-mono leading-none">
                  Errors
                </div>
                <div className="text-[8px] text-slate-600">
                  {toRate(input)}/min
                </div>
              </div>
              <div className="flex-1 relative h-8 bg-slate-800/50 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition"
                  style={{
                    width: `${input}%`,
                    backgroundColor:
                      phase === 'compare'
                        ? 'rgba(255, 255, 255, 0.25)'
                        : 'rgba(255, 255, 255, 0.12)',
                  }}
                />
                <div className="absolute inset-0 flex items-center px-2">
                  <span className="text-[10px] text-white/50 font-mono">
                    {input.toFixed(1)}
                  </span>
                </div>
              </div>
              <div className="w-16 text-right">
                {phase === 'compare' && (
                  <span className="text-[9px] text-white/40">&#9668; sampled</span>
                )}
              </div>
            </div>
          </div>

          {/* ── Surprise sparkline + improvement ── */}
          {surpriseHistory.length > 0 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wide">
                  Total Surprise
                </span>
                <span className="text-[10px] text-slate-500 font-mono">
                  {totalSurprise.toFixed(1)}
                </span>
              </div>
              <div className="flex gap-px items-end h-10 mb-2">
                {surpriseHistory.map((s, i) => (
                  <div
                    key={i}
                    className="flex-1 min-w-[4px] rounded-t bar-transition"
                    style={{
                      height: `${Math.max(4, (s / maxSurprise) * 100)}%`,
                      backgroundColor: `rgba(239, 68, 68, ${0.15 + (s / maxSurprise) * 0.45})`,
                    }}
                  />
                ))}
              </div>

              {improvement && (
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-[9px] font-bold uppercase tracking-widest text-emerald-500/60 shrink-0">
                    Better?
                  </span>
                  <p className="text-[11px] text-slate-500 leading-snug">
                    {improvement}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── Input stream ── */}
          <div className="mt-5 rounded-lg border border-slate-700/40 overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-800/30 border-b border-slate-700/20 flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                Input Stream
              </span>
              <span className="text-[9px] font-mono text-slate-600">
                {sim.state.logStream.length} events
              </span>
            </div>
            <div
              ref={logRef}
              className="h-36 overflow-y-auto bg-[#0c0f14] px-3 py-2 space-y-px"
            >
              {sim.state.logStream.length === 0 ? (
                <span className="text-[10px] text-slate-700 italic">
                  Waiting for events&hellip;
                </span>
              ) : (
                sim.state.logStream.map((entry, i) => (
                  <div key={i} className="flex gap-2 text-[10px] font-mono leading-relaxed">
                    <span className="text-slate-700 shrink-0">{entry.time}</span>
                    <span className={`shrink-0 w-7 ${LEVEL_STYLE[entry.level]}`}>
                      {entry.level}
                    </span>
                    <span className="text-slate-400">
                      {entry.message}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ── Decisions ── */}
          <div className="mt-3 rounded-lg border border-slate-700/40 overflow-hidden">
            <div className="px-3 py-1.5 bg-slate-800/30 border-b border-slate-700/20 flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-widest text-slate-500">
                Decisions
              </span>
              <span className="text-[9px] font-mono text-slate-600">
                {sim.state.decisions.filter(d => d.type === 'alert').length} alerts
                {' / '}
                {sim.state.decisions.length} total
              </span>
            </div>
            <div
              ref={decRef}
              className="h-40 overflow-y-auto bg-[#0c0f14] px-3 py-2 space-y-0.5"
            >
              {sim.state.decisions.length === 0 ? (
                <span className="text-[10px] text-slate-700 italic">
                  Processing&hellip;
                </span>
              ) : (
                sim.state.decisions.map((dec, i) => (
                  <div
                    key={i}
                    className={`rounded px-2 py-1 ${
                      dec.type === 'alert'
                        ? 'bg-red-500/[0.06] border border-red-500/15'
                        : ''
                    }`}
                  >
                    <div className="flex gap-2 text-[10px] font-mono leading-relaxed items-baseline">
                      <span className="text-slate-700 shrink-0">{dec.time}</span>
                      <span className={`shrink-0 w-7 ${LEVEL_STYLE[dec.log.level]}`}>
                        {dec.log.level}
                      </span>
                      <span className={dec.type === 'alert' ? 'text-slate-300' : 'text-slate-500'}>
                        {dec.log.message}
                      </span>
                      {dec.type === 'suppressed' && (
                        <span className="ml-auto text-[9px] text-slate-700 shrink-0">
                          suppressed
                        </span>
                      )}
                    </div>
                    {dec.type === 'alert' && (
                      <div className="flex items-center gap-2 mt-0.5 ml-[4.25rem]">
                        <span className="text-[9px] font-mono font-medium text-red-400/80">
                          ALERT
                        </span>
                        <span className="text-[9px] font-mono text-slate-500">
                          {dec.detail}
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* ── Legend ── */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-sm bg-violet-500/50" />
              <span>Prediction</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-sm bg-red-500/35" />
              <span>Under-predicted</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-sm bg-emerald-500/35" />
              <span>Over-predicted</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-2 rounded-sm bg-red-500/30" />
              <span>Surprise</span>
            </div>
          </div>

          <Controls sim={sim as ReturnType<typeof useSimulation>} />
        </>
      )}

      {/* ── Challenge tab ── */}
      {activeTab === 'challenge' && <ChallengeContent />}
    </div>
  );
}
