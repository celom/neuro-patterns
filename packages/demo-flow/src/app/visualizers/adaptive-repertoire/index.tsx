import { useRef, useState } from 'react';
import { useSimulation } from '../../use-simulation';
import { Controls } from '../../controls';
import { ChallengeContent } from './challenge-content';

// ── Types ────────────────────────────────────────────────────────────────────

interface Vec2 {
  x: number;
  y: number;
}

interface SensorState {
  id: string;
  biasAngle: number;
  weight: number;
  estimate: Vec2;
  error: number;
  coactivation: number;
}

interface State {
  target: Vec2;
  targetAngle: number;
  sensors: SensorState[];
  aggregate: Vec2;
  aggregateError: number;
  bestIndividualError: number;
  disagreement: number;
  ensembleErrorHistory: number[];
  bestIndivErrorHistory: number[];
  angularSpread: number;
  diversityMaintain: boolean;
  time: number;
}

// ── Constants ────────────────────────────────────────────────────────────────

const NUM_SENSORS = 7;
const HISTORY_LEN = 40;

const SENSOR_COLORS = [
  'rgb(239, 68, 68)', // red
  'rgb(249, 115, 22)', // orange
  'rgb(234, 179, 8)', // yellow
  'rgb(34, 197, 94)', // green
  'rgb(6, 182, 212)', // cyan
  'rgb(99, 102, 241)', // indigo
  'rgb(168, 85, 247)', // purple
];

// SVG field layout
const W = 480;
const H = 360;
const CX = W / 2;
const CY = H / 2;
const FIELD_R = 140;
const BIAS_MAG = 50; // how far sensors deviate from target
const NOISE_MAG = 15;

// ── Helpers ──────────────────────────────────────────────────────────────────

function dist(a: Vec2, b: Vec2): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  return d;
}

function circularVariance(angles: number[]): number {
  if (angles.length === 0) return 0;
  const sumCos = angles.reduce((s, a) => s + Math.cos(a), 0) / angles.length;
  const sumSin = angles.reduce((s, a) => s + Math.sin(a), 0) / angles.length;
  const R = Math.sqrt(sumCos ** 2 + sumSin ** 2);
  return 1 - R; // 0 = all same direction, 1 = maximally spread
}

function circularMean(angles: number[]): number {
  const sumCos = angles.reduce((s, a) => s + Math.cos(a), 0);
  const sumSin = angles.reduce((s, a) => s + Math.sin(a), 0);
  return Math.atan2(sumSin, sumCos);
}

// ── Simulation ───────────────────────────────────────────────────────────────

function init(): State {
  const sensors: SensorState[] = Array.from(
    { length: NUM_SENSORS },
    (_, i) => ({
      id: `S${i + 1}`,
      biasAngle: (i / NUM_SENSORS) * 2 * Math.PI,
      weight: 1 / NUM_SENSORS,
      estimate: { x: CX, y: CY },
      error: 0,
      coactivation: 0,
    }),
  );

  return {
    target: { x: CX, y: CY },
    targetAngle: 0,
    sensors,
    aggregate: { x: CX, y: CY },
    aggregateError: 0,
    bestIndividualError: 0,
    disagreement: 0,
    ensembleErrorHistory: [],
    bestIndivErrorHistory: [],
    angularSpread: 1,
    diversityMaintain: true,
    time: 0,
  };
}

function step(s: State, diversityOn: boolean): State {
  const time = s.time + 1;

  // 1. Move target along Lissajous curve
  const targetAngle = s.targetAngle + 0.07;
  const target: Vec2 = {
    x: CX + (FIELD_R - 30) * Math.sin(targetAngle * 1.0),
    y: CY + (FIELD_R - 30) * Math.sin(targetAngle * 1.3 + 0.7),
  };

  // 2. Sensor estimates: target + bias_vector + noise
  const sensors: SensorState[] = s.sensors.map((sensor) => {
    const biasX = BIAS_MAG * Math.cos(sensor.biasAngle);
    const biasY = BIAS_MAG * Math.sin(sensor.biasAngle);
    const noiseX = (Math.random() - 0.5) * NOISE_MAG;
    const noiseY = (Math.random() - 0.5) * NOISE_MAG;
    const estimate: Vec2 = {
      x: target.x + biasX + noiseX,
      y: target.y + biasY + noiseY,
    };
    const error = dist(estimate, target);
    return { ...sensor, estimate, error, coactivation: 0 };
  });

  // 3. Weighted aggregate
  const totalWeight = sensors.reduce((sum, s) => sum + s.weight, 0);
  const aggregate: Vec2 = {
    x:
      sensors.reduce((sum, s) => sum + s.estimate.x * s.weight, 0) /
      totalWeight,
    y:
      sensors.reduce((sum, s) => sum + s.estimate.y * s.weight, 0) /
      totalWeight,
  };
  const aggregateError = dist(aggregate, target);
  const bestIndividualError = Math.min(...sensors.map((s) => s.error));

  // 4. Hebbian update (BCM rule)
  const meanWeight = totalWeight / sensors.length;
  const updatedSensors = sensors.map((sensor) => {
    // Co-activation: inverse distance correlation with aggregate
    const distToAgg = dist(sensor.estimate, aggregate);
    const maxDist = BIAS_MAG * 2 + NOISE_MAG;
    const coactivation = 1 - distToAgg / maxDist;

    let delta: number;
    if (coactivation > 0) {
      delta = 0.02 * coactivation * (sensor.weight - meanWeight + 0.3);
    } else {
      delta = 0.01 * coactivation;
    }

    const newWeight = Math.max(0.01, sensor.weight + delta);
    return { ...sensor, weight: newWeight, coactivation };
  });

  // 5. Homeostatic regulation
  // Synaptic scaling decay
  const decayed = updatedSensors.map((sensor, i) => {
    const prev = s.sensors[i].weight;
    const w = sensor.weight <= prev ? sensor.weight * 0.98 : sensor.weight;
    return { ...sensor, weight: w };
  });

  // Competitive normalization to budget=1.0
  const wTotal = decayed.reduce((sum, s) => sum + s.weight, 0);
  const normalized = decayed.map((sensor) => ({
    ...sensor,
    weight: sensor.weight / wTotal,
  }));

  // Inactive pruning at threshold=0.02
  const pruned = normalized.map((sensor) => ({
    ...sensor,
    weight: sensor.weight < 0.02 ? 0.02 : sensor.weight,
  }));

  // Re-normalize after pruning
  const wTotal2 = pruned.reduce((sum, s) => sum + s.weight, 0);
  const finalSensors = pruned.map((sensor) => ({
    ...sensor,
    weight: sensor.weight / wTotal2,
  }));

  // 6. Diversity maintenance
  const diversitySensors = finalSensors.map((sensor, i) => {
    let biasAngle = sensor.biasAngle;

    if (diversityOn) {
      // Angular repulsion: push away from other sensors' bias angles
      let repulsion = 0;
      for (let j = 0; j < finalSensors.length; j++) {
        if (j === i) continue;
        const diff = angleDiff(biasAngle, finalSensors[j].biasAngle);
        const absDiff = Math.abs(diff);
        if (absDiff < Math.PI * 0.6) {
          repulsion += (diff > 0 ? 1 : -1) * 0.02 * (1 - absDiff / Math.PI);
        }
      }
      biasAngle += repulsion;
    } else {
      // Drift toward mean angle (groupthink collapse)
      const mean = circularMean(finalSensors.map((s) => s.biasAngle));
      const diff = angleDiff(biasAngle, mean);
      biasAngle -= diff * 0.04;
    }

    // Keep angle in [-PI, PI]
    while (biasAngle > Math.PI) biasAngle -= 2 * Math.PI;
    while (biasAngle < -Math.PI) biasAngle += 2 * Math.PI;

    return { ...sensor, biasAngle };
  });

  // 7. Compute metrics
  const angularSpread = circularVariance(
    diversitySensors.map((s) => s.biasAngle),
  );
  const disagreement = Math.sqrt(
    diversitySensors.reduce(
      (sum, s) => sum + s.weight * dist(s.estimate, aggregate) ** 2,
      0,
    ) / totalWeight,
  );

  const ensembleErrorHistory = [
    ...s.ensembleErrorHistory.slice(-(HISTORY_LEN - 1)),
    aggregateError,
  ];
  const bestIndivErrorHistory = [
    ...s.bestIndivErrorHistory.slice(-(HISTORY_LEN - 1)),
    bestIndividualError,
  ];

  return {
    target,
    targetAngle,
    sensors: diversitySensors,
    aggregate,
    aggregateError,
    bestIndividualError,
    disagreement,
    ensembleErrorHistory,
    bestIndivErrorHistory,
    angularSpread,
    diversityMaintain: diversityOn,
    time,
  };
}

// ── Component ────────────────────────────────────────────────────────────────

export function AdaptiveRepertoireViz() {
  const [diversityOn, setDiversityOn] = useState(true);
  const diversityRef = useRef(diversityOn);
  diversityRef.current = diversityOn;

  const [activeTab, setActiveTab] = useState<'simulation' | 'challenge'>(
    'simulation',
  );

  const sim = useSimulation(init, (s) => step(s, diversityRef.current), 500);

  const {
    target,
    sensors,
    aggregate,
    aggregateError,
    bestIndividualError,
    disagreement,
    ensembleErrorHistory,
    bestIndivErrorHistory,
    angularSpread,
  } = sim.state;

  const maxHistError = Math.max(
    ...ensembleErrorHistory,
    ...bestIndivErrorHistory,
    1,
  );
  const errorBarMax = Math.max(aggregateError, bestIndividualError, 1);
  const ensembleAdvantage = bestIndividualError - aggregateError;

  return (
    <div className="p-8 max-w-2xl mx-auto" {...sim.hoverHandlers}>
      {/* Header */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 rounded-full bg-blue-500" />
          <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
            Integration
          </span>
        </div>
        <h2 className="text-2xl font-bold tracking-tight">
          Adaptive Repertoire
        </h2>
        <p className="text-[13px] text-slate-400/70 mt-1.5 leading-relaxed">
          Population vector decoding: 7 differently-biased sensors cooperate.
          Weighted aggregation cancels uncorrelated errors — the ensemble
          outperforms any individual.
        </p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 mb-5 border-b border-slate-800/60">
        <button
          onClick={() => setActiveTab('simulation')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'simulation'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          Simulation
        </button>
        <button
          onClick={() => setActiveTab('challenge')}
          className={`px-3 py-2 text-[11px] font-medium transition-colors cursor-pointer -mb-px ${
            activeTab === 'challenge'
              ? 'text-blue-400 border-b-2 border-blue-400'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          In Practice
        </button>
      </div>

      {/* ── Simulation tab ── */}
      {activeTab === 'simulation' && (
        <>
          {/* SVG 2D Field */}
          <div className="w-full rounded-lg overflow-hidden border border-slate-800/60">
            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="w-full bg-[#0c0f14]"
            >
              {/* Grid dots */}
              {Array.from({ length: 11 }, (_, i) =>
                Array.from({ length: 9 }, (_, j) => {
                  const gx = (i / 10) * W;
                  const gy = (j / 8) * H;
                  const d = dist({ x: gx, y: gy }, { x: CX, y: CY });
                  if (d > FIELD_R + 10) return null;
                  return (
                    <circle
                      key={`g-${i}-${j}`}
                      cx={gx}
                      cy={gy}
                      r={0.8}
                      fill="rgb(51, 65, 85)"
                      opacity={0.15}
                    />
                  );
                }),
              )}

              {/* Field boundary circle */}
              <circle
                cx={CX}
                cy={CY}
                r={FIELD_R}
                fill="none"
                stroke="rgb(51, 65, 85)"
                strokeWidth={0.5}
                strokeDasharray="4 6"
                opacity={0.3}
              />

              {/* Bias direction indicator lines */}
              {sensors.map((s, i) => {
                const endX = CX + (FIELD_R + 5) * Math.cos(s.biasAngle);
                const endY = CY + (FIELD_R + 5) * Math.sin(s.biasAngle);
                return (
                  <line
                    key={`bias-${s.id}`}
                    x1={CX}
                    y1={CY}
                    x2={endX}
                    y2={endY}
                    stroke={SENSOR_COLORS[i]}
                    strokeWidth={0.5}
                    strokeDasharray="2 4"
                    opacity={0.15 + s.weight * NUM_SENSORS * 0.05}
                    className="focus-transition"
                  />
                );
              })}

              {/* Connection lines: sensor → aggregate (opacity ∝ weight) */}
              {sensors.map((s, i) => (
                <line
                  key={`conn-${s.id}`}
                  x1={s.estimate.x}
                  y1={s.estimate.y}
                  x2={aggregate.x}
                  y2={aggregate.y}
                  stroke={SENSOR_COLORS[i]}
                  strokeWidth={0.8 + s.weight * NUM_SENSORS * 1.2}
                  opacity={0.08 + s.weight * NUM_SENSORS * 0.12}
                  className="focus-transition"
                />
              ))}

              {/* Error vector: aggregate → target (red, when error > 3) */}
              {aggregateError > 3 && (
                <line
                  x1={aggregate.x}
                  y1={aggregate.y}
                  x2={target.x}
                  y2={target.y}
                  stroke="rgb(239, 68, 68)"
                  strokeWidth={1.5}
                  strokeDasharray="3 3"
                  opacity={Math.min(0.7, aggregateError / 60)}
                  className="focus-transition"
                />
              )}

              {/* Sensor estimate dots */}
              {sensors.map((s, i) => (
                <g key={`sensor-${s.id}`}>
                  <circle
                    cx={s.estimate.x}
                    cy={s.estimate.y}
                    r={4 + s.weight * NUM_SENSORS * 3}
                    fill={SENSOR_COLORS[i]}
                    opacity={0.15 + s.weight * NUM_SENSORS * 0.15}
                    className="ripple-transition"
                  />
                  <circle
                    cx={s.estimate.x}
                    cy={s.estimate.y}
                    r={3}
                    fill={SENSOR_COLORS[i]}
                    opacity={0.4 + s.weight * NUM_SENSORS * 0.3}
                    className="ripple-transition"
                  />
                  <text
                    x={s.estimate.x}
                    y={s.estimate.y - 8}
                    textAnchor="middle"
                    fill={SENSOR_COLORS[i]}
                    fontSize={8}
                    fontFamily="ui-monospace, monospace"
                    opacity={0.6}
                  >
                    {s.id}
                  </text>
                </g>
              ))}

              {/* Aggregate dot with glow */}
              <circle
                cx={aggregate.x}
                cy={aggregate.y}
                r={12}
                fill="rgb(59, 130, 246)"
                opacity={0.1}
                className="ripple-transition"
              />
              <circle
                cx={aggregate.x}
                cy={aggregate.y}
                r={6}
                fill="rgb(59, 130, 246)"
                opacity={0.3}
                className="ripple-transition"
              />
              <circle
                cx={aggregate.x}
                cy={aggregate.y}
                r={4}
                fill="rgb(59, 130, 246)"
                className="ripple-transition"
              />

              {/* Target crosshair */}
              <line
                x1={target.x - 7}
                y1={target.y}
                x2={target.x + 7}
                y2={target.y}
                stroke="white"
                strokeWidth={1.5}
                opacity={0.7}
                className="focus-transition"
              />
              <line
                x1={target.x}
                y1={target.y - 7}
                x2={target.x}
                y2={target.y + 7}
                stroke="white"
                strokeWidth={1.5}
                opacity={0.7}
                className="focus-transition"
              />
              <circle
                cx={target.x}
                cy={target.y}
                r={3}
                fill="none"
                stroke="white"
                strokeWidth={1}
                opacity={0.5}
                className="focus-transition"
              />
            </svg>
          </div>

          {/* Error Comparison */}
          <div className="mt-5 space-y-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Error Comparison
              </span>
              {ensembleAdvantage > 0 && (
                <span className="text-[10px] text-emerald-400/80 font-mono">
                  Ensemble wins by {ensembleAdvantage.toFixed(1)} units
                </span>
              )}
              {ensembleAdvantage <= 0 && (
                <span className="text-[10px] text-red-400/80 font-mono">
                  Individual better by {(-ensembleAdvantage).toFixed(1)} units
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <span className="text-[11px] text-blue-400/70 w-20 text-right font-mono">
                Ensemble
              </span>
              <div className="flex-1 relative h-4 bg-slate-800/40 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition bg-blue-500/50"
                  style={{
                    width: `${Math.min(100, (aggregateError / errorBarMax) * 100)}%`,
                  }}
                />
              </div>
              <span className="text-[10px] text-blue-400/70 font-mono w-12 text-right">
                {aggregateError.toFixed(1)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-slate-500 w-20 text-right font-mono">
                Best Indiv
              </span>
              <div className="flex-1 relative h-4 bg-slate-800/40 rounded overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 rounded bar-transition bg-slate-500/40"
                  style={{
                    width: `${Math.min(100, (bestIndividualError / errorBarMax) * 100)}%`,
                  }}
                />
              </div>
              <span className="text-[10px] text-slate-500 font-mono w-12 text-right">
                {bestIndividualError.toFixed(1)}
              </span>
            </div>
          </div>

          {/* Member Cards */}
          <div className="mt-5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block mb-2">
              Members
            </span>
            <div className="space-y-1">
              {sensors.map((s, i) => (
                <div key={s.id} className="flex items-center gap-2">
                  <span
                    className="text-[10px] font-mono w-6 text-right"
                    style={{ color: SENSOR_COLORS[i] }}
                  >
                    {s.id}
                  </span>

                  {/* Weight bar */}
                  <div className="w-16 relative h-4 bg-slate-800/40 rounded overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 rounded bar-transition"
                      style={{
                        width: `${Math.min(100, s.weight * NUM_SENSORS * 100)}%`,
                        backgroundColor: SENSOR_COLORS[i],
                        opacity: 0.5,
                      }}
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-[8px] text-white/50 font-mono">
                        {(s.weight * 100).toFixed(0)}%
                      </span>
                    </div>
                  </div>

                  {/* Error bar */}
                  <div className="flex-1 relative h-4 bg-slate-800/40 rounded overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 rounded bar-transition"
                      style={{
                        width: `${Math.min(100, (s.error / (BIAS_MAG + NOISE_MAG)) * 100)}%`,
                        backgroundColor: SENSOR_COLORS[i],
                        opacity: 0.3,
                      }}
                    />
                    <div className="absolute inset-0 flex items-center px-1.5">
                      <span className="text-[8px] text-white/40 font-mono">
                        err {s.error.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Diversity Section */}
          <div
            className={`mt-5 p-3 rounded-lg border ${
              angularSpread < 0.3
                ? 'border-red-500/30 bg-red-950/10'
                : 'border-slate-700/40 bg-slate-800/20'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Diversity
              </span>
              <button
                onClick={() => setDiversityOn(!diversityOn)}
                className={`px-3 py-1 text-[10px] font-medium rounded cursor-pointer transition-colors ${
                  diversityOn
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-400 border border-red-500/30'
                }`}
              >
                Maintain Diversity: {diversityOn ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Diversity gauge */}
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-slate-500 font-mono w-16 text-right">
                Spread
              </span>
              <div className="flex-1 h-3 bg-slate-800/40 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bar-transition"
                  style={{
                    width: `${Math.min(100, angularSpread * 100)}%`,
                    backgroundColor:
                      angularSpread > 0.5
                        ? 'rgb(16, 185, 129)'
                        : angularSpread > 0.3
                          ? 'rgb(245, 158, 11)'
                          : 'rgb(239, 68, 68)',
                  }}
                />
              </div>
              <span className="text-[10px] text-slate-500 font-mono w-10 text-right">
                {angularSpread.toFixed(2)}
              </span>
            </div>

            {/* Disagreement */}
            <div className="flex items-center gap-3 mt-1.5">
              <span className="text-[10px] text-slate-500 font-mono w-16 text-right">
                Disagree
              </span>
              <div className="flex-1 h-3 bg-slate-800/40 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bar-transition"
                  style={{
                    width: `${Math.min(100, (disagreement / 60) * 100)}%`,
                    backgroundColor:
                      disagreement > 30
                        ? 'rgb(16, 185, 129)'
                        : disagreement > 15
                          ? 'rgb(245, 158, 11)'
                          : 'rgb(239, 68, 68)',
                  }}
                />
              </div>
              <span className="text-[10px] text-slate-500 font-mono w-10 text-right">
                {disagreement.toFixed(1)}
              </span>
            </div>

            {angularSpread < 0.3 && (
              <p className="mt-2 text-[11px] text-red-400/80 leading-snug">
                Potemkin Ensemble: biases have converged — error cancellation
                lost. The ensemble is no better than a single estimator.
              </p>
            )}
          </div>

          {/* Error History Sparkline */}
          {ensembleErrorHistory.length > 1 && (
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                  Error History
                </span>
                <div className="flex items-center gap-3 text-[9px] text-slate-500">
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-3 h-0.5 bg-blue-500 rounded" />
                    Ensemble
                  </span>
                  <span className="flex items-center gap-1">
                    <span className="inline-block w-3 h-0.5 bg-slate-500 rounded" />
                    Best Individual
                  </span>
                </div>
              </div>
              <div className="w-full h-14 rounded bg-slate-800/30 overflow-hidden">
                <svg
                  viewBox={`0 0 ${HISTORY_LEN} 50`}
                  preserveAspectRatio="none"
                  className="w-full h-full"
                >
                  {/* Best individual line (behind) */}
                  <polyline
                    fill="none"
                    stroke="rgb(100, 116, 139)"
                    strokeWidth={1}
                    opacity={0.5}
                    points={bestIndivErrorHistory
                      .map(
                        (v, i) => `${i},${50 - (v / maxHistError) * 45}`,
                      )
                      .join(' ')}
                  />
                  {/* Ensemble line (front) */}
                  <polyline
                    fill="none"
                    stroke="rgb(59, 130, 246)"
                    strokeWidth={1.2}
                    opacity={0.8}
                    points={ensembleErrorHistory
                      .map(
                        (v, i) => `${i},${50 - (v / maxHistError) * 45}`,
                      )
                      .join(' ')}
                  />
                </svg>
              </div>
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
            <div className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-white/70" />
              <span>Target</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 rounded-full bg-blue-500" />
              <span>Aggregate</span>
            </div>
            {sensors.map((s, i) => (
              <div key={s.id} className="flex items-center gap-1">
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ backgroundColor: SENSOR_COLORS[i] }}
                />
                <span>{s.id}</span>
              </div>
            ))}
            <div className="flex items-center gap-1">
              <span className="inline-block w-3 h-px bg-red-500" />
              <span>Error</span>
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
