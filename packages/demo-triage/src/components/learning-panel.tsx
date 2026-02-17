import { usePipeline } from '../pipeline/use-pipeline';
import { Sparkline } from './sparkline';
import type { ModelSnapshot } from '../domain/model-impact-types';

const MEMBER_LABELS: Record<string, string> = {
  'channel-heuristic': 'Channel',
  'keyword-scanner': 'Keywords',
  'recency-bias': 'Recency',
};

function extractSeries(
  history: ModelSnapshot[],
  fn: (s: ModelSnapshot) => number
): number[] {
  return history.map(fn);
}

/** Horizontal bar fill: maps [0.1, 3.0] onto 0–100% width, baseline at 1.0. */
function weightBarWidth(weight: number): number {
  return Math.max(0, Math.min(100, ((weight - 0.1) / 2.9) * 100));
}

export function LearningPanel() {
  const { state } = usePipeline();
  const stages = state.stageStates;
  const impact = state.modelImpact;
  const feedback = state.userFeedback;

  const members = stages?.repertoire?.members ?? [];
  const predictor = stages?.predictor ?? null;
  const weightDrift = impact.drifts.weightDrift;

  return (
    <div className="flex flex-col gap-3 overflow-y-auto rounded-lg border border-border-default bg-bg-card p-3 min-w-0">
      <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
        Learning Weights
      </h3>

      {/* Section A: Member Weights */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
          Member Weights
        </span>
        {members.map((m, i) => {
          const history = extractSeries(
            impact.history,
            (s) => s.memberWeights[i] ?? 1
          );
          return (
            <div key={m.id} className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-text-secondary w-[56px] shrink-0 truncate">
                  {MEMBER_LABELS[m.id] ?? m.id}
                </span>
                <div className="flex-1 min-w-0">
                  <Sparkline
                    data={history}
                    color="var(--color-stage-repertoire)"
                    min={0.1}
                    max={3.0}
                  />
                </div>
                <span className="text-[10px] font-mono text-text-primary w-[36px] text-right shrink-0">
                  {m.weight.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-bg-secondary overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${weightBarWidth(m.weight)}%`,
                    backgroundColor: 'var(--color-stage-repertoire)',
                  }}
                />
              </div>
            </div>
          );
        })}
        {members.length === 0 && (
          <span className="text-[10px] text-text-secondary italic">
            Waiting for data...
          </span>
        )}
      </div>

      {/* Divider */}
      <div className="h-px bg-border-default" />

      {/* Section B: Predictor Bias */}
      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
          Predictor Bias
        </span>
        {predictor ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <Sparkline
                data={extractSeries(impact.history, (s) => s.predictorBias)}
                color="var(--color-stage-predictor)"
              />
            </div>
            <span className="text-[10px] font-mono text-text-primary w-[44px] text-right shrink-0">
              {predictor.bias >= 0 ? '+' : ''}
              {predictor.bias.toFixed(2)}
            </span>
          </div>
        ) : (
          <span className="text-[10px] text-text-secondary italic">
            No predictions yet
          </span>
        )}
      </div>

      {/* Divider */}
      <div className="h-px bg-border-default" />

      {/* Section C: Learning State */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary">
          Learning State
        </span>

        {/* Learning rate sparkline */}
        {predictor && (
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-text-secondary w-[56px] shrink-0">
              LR
            </span>
            <div className="flex-1 min-w-0">
              <Sparkline
                data={extractSeries(impact.history, (s) => s.learningRate)}
                color="var(--color-stage-predictor)"
                min={0}
                max={0.1}
              />
            </div>
            <span className="text-[10px] font-mono text-text-primary w-[44px] text-right shrink-0">
              {predictor.learningRate.toFixed(4)}
            </span>
          </div>
        )}

        {/* Feedback counts */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-[10px] text-text-secondary">Engaged</span>
            <span className="text-[10px] font-mono text-text-primary">
              {feedback.engagedCount}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
            <span className="text-[10px] text-text-secondary">Dismissed</span>
            <span className="text-[10px] font-mono text-text-primary">
              {feedback.dismissedCount}
            </span>
          </div>
        </div>

        {/* Weight drift bar */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-text-secondary w-[56px] shrink-0">
            Wt Drift
          </span>
          <div className="flex-1 h-2 rounded-full bg-bg-secondary overflow-hidden">
            <div
              className="h-full rounded-full bg-impact-accent transition-all duration-300"
              style={{ width: `${Math.round(weightDrift * 100)}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-text-primary w-[32px] text-right shrink-0">
            {Math.round(weightDrift * 100)}%
          </span>
        </div>
      </div>
    </div>
  );
}
