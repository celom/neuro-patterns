// ---------------------------------------------------------------------------
// Ablation Study Harness
// ---------------------------------------------------------------------------
//
// Systematically remove patterns from the cognitive loop topology and
// measure behavioral impact. Because every pattern slot has a no-op
// default, "removing" a pattern just means not calling its .with*()
// method — the architecture already supports this.

import type {
  AfferentTransducer,
  BehaviorTap,
  ConsolidationLoop,
  CounterfactualEngine,
  DialController,
  IntentionalStanceAdapter,
  NarrativeSelf,
  Observer,
  Pandemonium,
  PredictiveHierarchy,
  Repertoire,
  Workspace,
} from '@celom/neuro-patterns';
import { createCognitiveLoop } from './cognitive-loop.js';
import type { DomainAdapter } from './domain-adapter.js';
import type { TickTrace } from './tick-trace.js';
import { createTopology, type ObserverFeed } from './topology.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export const ALL_SLOTS = [
  'transducer',
  'prediction',
  'competition',
  'workspace',
  'dial',
  'observer',
  'narrative',
  'consolidation',
  'counterfactuals',
  'intentionalStance',
  'repertoire',
] as const;

export type PatternSlot = (typeof ALL_SLOTS)[number];

export interface PatternFactories<T> {
  transducer?: () => AfferentTransducer<T>;
  prediction?: () => PredictiveHierarchy<T>;
  competition?: () => Pandemonium<T, T>;
  workspace?: () => Workspace<T>;
  dial?: () => DialController;
  observer?: () => Observer<T>;
  narrative?: () => NarrativeSelf<T>;
  consolidation?: () => ConsolidationLoop<T>;
  counterfactuals?: () => CounterfactualEngine<T>;
  intentionalStance?: () => IntentionalStanceAdapter<T>;
  repertoire?: () => Repertoire<T, T>;
}

export interface AblationConfig<T> {
  /** Factory for fresh adapter instances (each run gets its own). */
  adapter: () => DomainAdapter<T>;
  /** Pattern factories — only slots with factories are considered "active". */
  patterns: PatternFactories<T>;
  /** Fixed input sequence fed to all configs (overrides adapter.perceive). */
  inputSequence?: T[];
  /** Number of ticks to run. Defaults to inputSequence.length or 20. */
  ticks?: number;
  /** Distance function for action comparison. Defaults to numeric subtraction. */
  actionDistance?: (a: T, b: T) => number;
  /** Norm for prediction error arrays. Defaults to average absolute value. */
  errorNorm?: (errors: T[]) => number;
  /** Feed for the observer slot; see `withObserver`. */
  observerFeed?: (trace: TickTrace<T>) => ObserverFeed<T>;
  /** Tap the intentional-stance slot's adapters wrap; see `withIntentionalStance`. */
  stanceTap?: BehaviorTap<T>;
}

export interface AblationMetrics {
  /** Variance of action values across ticks. */
  actionVariance: number;
  /** Mean prediction error magnitude. */
  predictionErrorMean: number;
  /** Fraction of ticks where workspace ignited. */
  broadcastRate: number;
  /** Total observer divergences across all ticks. */
  divergenceCount: number;
  /** Average appraisal salience. */
  meanSalience: number;
  /** Average distance from baseline actions (0 for baseline itself). */
  actionDrift: number;
}

export interface AblationResult<T> {
  configName: string;
  removedSlots: PatternSlot[];
  traces: TickTrace<T>[];
  metrics: AblationMetrics;
}

export interface AblationComparison {
  slot: PatternSlot;
  baseline: AblationMetrics;
  ablated: AblationMetrics;
  deltas: Record<keyof AblationMetrics, number>;
}

export interface AblationStudy<T> {
  baseline: AblationResult<T>;
  ablations: AblationResult<T>[];
  compare(): AblationComparison[];
}

// ---------------------------------------------------------------------------
// Internals
// ---------------------------------------------------------------------------

function buildAndRun<T>(
  config: AblationConfig<T>,
  includeSlots: Set<PatternSlot>,
  ticks: number,
): TickTrace<T>[] {
  const adapter = wrapAdapter(config, ticks);
  const builder = createTopology(adapter);

  if (includeSlots.has('transducer') && config.patterns.transducer) {
    builder.withTransducer(config.patterns.transducer());
  }
  if (includeSlots.has('prediction') && config.patterns.prediction) {
    builder.withPrediction(config.patterns.prediction());
  }
  if (includeSlots.has('competition') && config.patterns.competition) {
    builder.withCompetition(config.patterns.competition());
  }
  if (includeSlots.has('workspace') && config.patterns.workspace) {
    builder.withWorkspace(config.patterns.workspace());
  }
  if (includeSlots.has('dial') && config.patterns.dial) {
    builder.withDial(config.patterns.dial());
  }
  if (includeSlots.has('observer') && config.patterns.observer) {
    builder.withObserver(config.patterns.observer(), config.observerFeed);
  }
  if (includeSlots.has('narrative') && config.patterns.narrative) {
    builder.withNarrative(config.patterns.narrative());
  }
  if (includeSlots.has('consolidation') && config.patterns.consolidation) {
    builder.withConsolidation(config.patterns.consolidation());
  }
  if (includeSlots.has('counterfactuals') && config.patterns.counterfactuals) {
    builder.withCounterfactuals(config.patterns.counterfactuals());
  }
  if (
    includeSlots.has('intentionalStance') &&
    config.patterns.intentionalStance
  ) {
    builder.withIntentionalStance(config.patterns.intentionalStance(), config.stanceTap);
  }
  if (includeSlots.has('repertoire') && config.patterns.repertoire) {
    builder.withRepertoire(config.patterns.repertoire());
  }

  const loop = createCognitiveLoop(builder.build());
  return loop.run(ticks);
}

function wrapAdapter<T>(
  config: AblationConfig<T>,
  _ticks: number,
): DomainAdapter<T> {
  if (config.inputSequence) {
    let index = 0;
    const seq = config.inputSequence;
    const inner = config.adapter();
    return {
      perceive(): T {
        return seq[index++ % seq.length];
      },
      act(action: T): void {
        inner.act(action);
      },
      magnitude: (value) => inner.magnitude(value),
    };
  }
  return config.adapter();
}

function defaultDistance(a: unknown, b: unknown): number {
  return Math.abs((a as number) - (b as number));
}

function defaultErrorNorm(errors: unknown[]): number {
  if (errors.length === 0) return 0;
  return (
    errors.reduce<number>((sum, e) => sum + Math.abs(e as number), 0) /
    errors.length
  );
}

function computeMetrics<T>(
  traces: TickTrace<T>[],
  baselineActions: T[] | null,
  distFn: (a: T, b: T) => number,
  errFn: (errors: T[]) => number,
): AblationMetrics {
  const n = traces.length;
  if (n === 0) {
    return {
      actionVariance: 0,
      predictionErrorMean: 0,
      broadcastRate: 0,
      divergenceCount: 0,
      meanSalience: 0,
      actionDrift: 0,
    };
  }

  // Action variance
  const actions = traces.map((t) => t.action);
  const meanDist =
    actions.reduce<number>((sum, a, i) => {
      if (i === 0) return 0;
      return sum + distFn(a, actions[0]);
    }, 0) / Math.max(n - 1, 1);
  const actionVariance =
    actions.reduce<number>((sum, a) => {
      const d = distFn(a, actions[0]) - meanDist;
      return sum + d * d;
    }, 0) / n;

  // Prediction error mean
  let totalErrors = 0;
  let errorSum = 0;
  for (const t of traces) {
    if (t.predictionErrors && t.predictionErrors.length > 0) {
      errorSum += errFn(t.predictionErrors);
      totalErrors++;
    }
  }
  const predictionErrorMean = totalErrors > 0 ? errorSum / totalErrors : 0;

  // Broadcast rate
  const broadcastRate = traces.filter((t) => t.broadcast !== null).length / n;

  // Divergence count
  const divergenceCount = traces.reduce(
    (sum, t) => sum + t.divergences.length,
    0,
  );

  // Mean salience
  const meanSalience =
    traces.reduce((sum, t) => sum + (t.appraisal?.salience ?? 0), 0) / n;

  // Action drift from baseline
  let actionDrift = 0;
  if (baselineActions) {
    const len = Math.min(actions.length, baselineActions.length);
    actionDrift =
      actions.reduce<number>((sum, a, i) => {
        if (i >= len) return sum;
        return sum + distFn(a, baselineActions[i]);
      }, 0) / len;
  }

  return {
    actionVariance,
    predictionErrorMean,
    broadcastRate,
    divergenceCount,
    meanSalience,
    actionDrift,
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function runAblationStudy<T>(
  config: AblationConfig<T>,
): AblationStudy<T> {
  const distFn =
    config.actionDistance ?? (defaultDistance as (a: T, b: T) => number);
  const errFn =
    config.errorNorm ?? (defaultErrorNorm as (errors: T[]) => number);
  const ticks = config.ticks ?? config.inputSequence?.length ?? 20;

  // Determine which slots are active (have factories)
  const activeSlots: PatternSlot[] = ALL_SLOTS.filter(
    (slot) => config.patterns[slot] !== undefined,
  );
  const allActive = new Set<PatternSlot>(activeSlots);

  // Run baseline (all active patterns)
  const baselineTraces = buildAndRun(config, allActive, ticks);
  const baselineActions = baselineTraces.map((t) => t.action);
  const baselineMetrics = computeMetrics(baselineTraces, null, distFn, errFn);

  const baseline: AblationResult<T> = {
    configName: 'full',
    removedSlots: [],
    traces: baselineTraces,
    metrics: baselineMetrics,
  };

  // Run ablations (remove one active slot at a time)
  const ablations: AblationResult<T>[] = activeSlots.map((slot) => {
    const reduced = new Set(allActive);
    reduced.delete(slot);
    const traces = buildAndRun(config, reduced, ticks);
    const metrics = computeMetrics(traces, baselineActions, distFn, errFn);
    return {
      configName: `no-${slot}`,
      removedSlots: [slot],
      traces,
      metrics,
    };
  });

  return {
    baseline,
    ablations,
    compare(): AblationComparison[] {
      return ablations.map((abl) => ({
        slot: abl.removedSlots[0],
        baseline: baselineMetrics,
        ablated: abl.metrics,
        deltas: {
          actionVariance:
            abl.metrics.actionVariance - baselineMetrics.actionVariance,
          predictionErrorMean:
            abl.metrics.predictionErrorMean -
            baselineMetrics.predictionErrorMean,
          broadcastRate:
            abl.metrics.broadcastRate - baselineMetrics.broadcastRate,
          divergenceCount:
            abl.metrics.divergenceCount - baselineMetrics.divergenceCount,
          meanSalience: abl.metrics.meanSalience - baselineMetrics.meanSalience,
          actionDrift: abl.metrics.actionDrift,
        },
      }));
    },
  };
}
