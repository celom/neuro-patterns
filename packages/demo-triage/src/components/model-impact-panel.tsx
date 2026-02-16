import { usePipeline } from '../pipeline/use-pipeline';
import { Sparkline } from './sparkline';
import type { ModelImpactState, ModelSnapshot } from '../domain/model-impact-types';

function extractSeries(
  history: ModelSnapshot[],
  fn: (s: ModelSnapshot) => number
): number[] {
  return history.map(fn);
}

const TRAJECTORY_ROWS: Array<{
  label: string;
  color: string;
  extract: (s: ModelSnapshot) => number;
  min?: number;
  max?: number;
  format: (v: number) => string;
}> = [
  {
    label: 'Predictor Bias',
    color: 'var(--color-stage-predictor)',
    extract: (s) => s.predictorBias,
    format: (v) => v.toFixed(2),
  },
  {
    label: 'Learning Rate',
    color: 'var(--color-stage-predictor)',
    extract: (s) => s.learningRate,
    min: 0,
    max: 0.05,
    format: (v) => v.toFixed(4),
  },
  {
    label: 'Avg Magnitude',
    color: 'var(--color-stage-observer)',
    extract: (s) => s.avgMagnitude,
    format: (v) => v.toFixed(1),
  },
  {
    label: 'Modulation Count',
    color: 'var(--color-stage-observer)',
    extract: (s) => s.modulationCount,
    min: 0,
    format: (v) => String(Math.round(v)),
  },
  {
    label: 'Avg Member Weight',
    color: 'var(--color-stage-repertoire)',
    extract: (s) =>
      s.memberWeights.length > 0
        ? s.memberWeights.reduce((a, b) => a + b, 0) / s.memberWeights.length
        : 1,
    min: 0.8,
    max: 1.2,
    format: (v) => v.toFixed(3),
  },
];

function TrajectoryCard({ impact }: { impact: ModelImpactState }) {
  return (
    <div className="rounded-lg border border-border-default bg-bg-card p-3 flex flex-col gap-1.5">
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
        Trajectory
      </h3>
      {TRAJECTORY_ROWS.map((row) => {
        const data = extractSeries(impact.history, row.extract);
        const current = data.length > 0 ? data[data.length - 1] : 0;
        return (
          <div key={row.label} className="flex items-center gap-2">
            <span className="text-[10px] text-text-secondary w-[90px] shrink-0 truncate">
              {row.label}
            </span>
            <div className="flex-1 min-w-0">
              <Sparkline
                data={data}
                color={row.color}
                min={row.min}
                max={row.max}
              />
            </div>
            <span className="text-[10px] font-mono text-text-primary w-[50px] text-right shrink-0">
              {row.format(current)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

const DRIFT_ROWS: Array<{ label: string; key: keyof ModelImpactState['drifts'] }> =
  [
    { label: 'Bias Drift', key: 'bias' },
    { label: 'LR Decay', key: 'learningRate' },
    { label: 'Weight Drift', key: 'weightDrift' },
    { label: 'Mod. Pressure', key: 'modulationPressure' },
    { label: 'Divergence', key: 'magnitudeDrift' },
  ];

function DriftCard({ impact }: { impact: ModelImpactState }) {
  return (
    <div className="rounded-lg border border-border-default bg-bg-card p-3 flex flex-col gap-2">
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
        Drift from Baseline
      </h3>
      {DRIFT_ROWS.map((row) => {
        const value = impact.drifts[row.key];
        const pct = Math.round(value * 100);
        return (
          <div key={row.key} className="flex items-center gap-2">
            <span className="text-[10px] text-text-secondary w-[85px] shrink-0 truncate">
              {row.label}
            </span>
            <div className="flex-1 h-2 rounded-full bg-bg-secondary overflow-hidden">
              <div
                className="h-full rounded-full bg-impact-accent transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-[10px] font-mono text-text-primary w-[32px] text-right shrink-0">
              {pct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

function scoreColor(score: number): string {
  if (score < 25) return 'var(--color-text-secondary)';
  if (score < 50) return 'var(--color-impact-accent)';
  if (score < 75) return 'var(--color-stage-pandemonium)';
  return 'var(--color-stage-observer)';
}

function CompositeScoreCard({ impact }: { impact: ModelImpactState }) {
  const score = impact.compositeScore;
  const color = scoreColor(score);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="rounded-lg border border-border-default bg-bg-card p-3 flex flex-col items-center gap-3">
      <h3 className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary self-start">
        Composite Impact
      </h3>
      <div className="relative w-24 h-24">
        <svg viewBox="0 0 88 88" className="w-full h-full -rotate-90">
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke="var(--color-bg-secondary)"
            strokeWidth="6"
          />
          <circle
            cx="44"
            cy="44"
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="6"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span
            className="font-mono text-2xl font-bold"
            style={{ color }}
          >
            {score}
          </span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 w-full">
        {DRIFT_ROWS.map((row) => (
          <div key={row.key} className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-impact-accent" />
            <span className="text-[9px] text-text-secondary truncate">
              {row.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ModelImpactPanel() {
  const { state } = usePipeline();
  const impact = state.modelImpact;

  return (
    <section className="flex flex-col gap-3 px-4 pt-3">
      <div className="flex items-center gap-2 px-1">
        <div className="h-px flex-1 bg-border-default" />
        <h2 className="text-[10px] font-semibold uppercase tracking-widest text-text-secondary whitespace-nowrap">
          Model Impact
        </h2>
        <div className="h-px flex-1 bg-border-default" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <TrajectoryCard impact={impact} />
        <DriftCard impact={impact} />
        <CompositeScoreCard impact={impact} />
      </div>
    </section>
  );
}
