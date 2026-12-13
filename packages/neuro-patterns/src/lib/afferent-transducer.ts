import type { Broadcast } from './global-workspace.js';
import type { SelfReport } from './heterophenomenological-observer.js';
import type {
  GainFunction,
  ModulatorChannel,
  ModulatorDrive,
} from './neuromodulatory-dial.js';
import type { SomaticMarker } from './memory-consolidation.js';
import type { Bid, Demon, InhibitionStrategy } from './pandemonium.js';

/**
 * Each dimension is a scalar in [0,1]. Valence: 0 aversive, 0.5 neutral,
 * 1 appetitive.
 */
export type AppraisalDimension =
  | 'valence'
  | 'arousal'
  | 'novelty'
  | 'goal-relevance'
  | 'conflict';

/** Every {@link AppraisalDimension}, in canonical order. */
export const APPRAISAL_DIMENSIONS: readonly AppraisalDimension[] = [
  'valence',
  'arousal',
  'novelty',
  'goal-relevance',
  'conflict',
] as const;

/** Scores one dimension from the raw input alone. */
export interface TransductionCheck<TRaw> {
  dimension: AppraisalDimension;
  /** The transducer clamps the result to [0,1]. */
  check(input: TRaw): number;
}

/** Dimension values and salience of one appraisal. */
export interface AppraisalProfile {
  readonly dimensions: Readonly<Record<AppraisalDimension, number>>;
  /**
   * In [0,1]. `arousal * goal-relevance` for a
   * {@link dualRouteDraftStrategy} draft; the strength-weighted mean of
   * draft saliences for a profile blended by {@link createDefaultSignalRouter}.
   */
  readonly salience: number;
}

/**
 * Candidate interpretation of the input, emitted by a {@link DraftStrategy}
 * and resolved by a {@link SignalRouter}.
 */
export interface SignalDraft {
  profile: AppraisalProfile;
  /** Route name, e.g. `'subcortical'`. */
  route: string;
  /**
   * Relative route latency. The default router ignores it; an
   * `InhibitionStrategy` may score on it.
   */
  latency: number;
}

/**
 * Generates {@link SignalDraft}s from dimension values. The transducer does
 * not check the draft count; a single draft leaves the router nothing to
 * resolve.
 */
export interface DraftStrategy {
  draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[];
}

/** Predicts the dimension values for an input. */
export interface AppraisalExpectation<TRaw> {
  /**
   * Called with the raw input. Only `dimensions` is read; omitted
   * dimensions are not compared.
   */
  expect(context: TRaw): Partial<AppraisalProfile>;
}

/**
 * Nonzero mismatch between an {@link AppraisalExpectation} and a dimension.
 * The mean `magnitude` is added to conflict before interaction rules run,
 * so a rule with source `'conflict'` reads it in the same `transduce` call.
 */
export interface AppraisalError {
  dimension: AppraisalDimension;
  expected: number;
  /** Check output after gain hooks. */
  actual: number;
  /** `|actual - expected|`, above 0. */
  magnitude: number;
}

/**
 * Reappraisal: rewrites `target` from `source`. Runs after appraisal-error
 * feedback and before drafting, in array order; each rule reads the values
 * earlier rules wrote.
 */
export interface InteractionRule {
  source: AppraisalDimension;
  target: AppraisalDimension;
  /** Return the new target value; the transducer clamps it to [0,1]. */
  interact(sourceValue: number, targetValue: number): number;
}

/**
 * Multiplies a dimension's check output, then clamps to [0,1]. Read on
 * every `transduce`; see {@link attentionGainForDimension}.
 */
export interface TransductionGainHook {
  dimension: AppraisalDimension;
  gain: number;
}

/** Output of one transduction. */
export interface AppraisalSignals {
  /** For the Neuromodulatory Dial. */
  drives: ModulatorDrive[];
  /** For a Global Workspace broadcast; see {@link appraisalAsBroadcast}. */
  salience: number;
  /** Keyed by dimension; see {@link appraisalModulatedDemon}. */
  demonModifiers: Record<string, number>;
  /** Set by the transducer; empty without an expectation. */
  appraisalErrors: AppraisalError[];
  /**
   * The resolved profile. {@link createDefaultSignalRouter} sets it
   * whenever a draft survives.
   */
  profile?: AppraisalProfile;
}

/** Resolves drafts to {@link AppraisalSignals}. */
export interface SignalRouter {
  route(drafts: SignalDraft[]): AppraisalSignals;
}

export interface AfferentTransducerConfig<TRaw> {
  /** One per dimension; a dimension without a check reads 0. */
  checks: TransductionCheck<TRaw>[];
  draftStrategy: DraftStrategy;
  router: SignalRouter;
  interactions?: InteractionRule[];
  expectation?: AppraisalExpectation<TRaw>;
  gainHooks?: TransductionGainHook[];
}

/** Translates raw input to {@link AppraisalSignals}. */
export interface AfferentTransducer<TRaw> {
  transduce(input: TRaw): AppraisalSignals;
  /** Drafts from the latest `transduce`; empty before the first. */
  readonly lastDrafts: readonly SignalDraft[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function buildProfile(
  dimensions: Record<AppraisalDimension, number>,
): AppraisalProfile {
  return {
    dimensions: { ...dimensions },
    salience: clamp(dimensions['arousal'] * dimensions['goal-relevance'], 0, 1),
  };
}

function computeAppraisalErrors(
  actual: Record<AppraisalDimension, number>,
  expected: Partial<AppraisalProfile>,
): AppraisalError[] {
  const errors: AppraisalError[] = [];
  if (!expected.dimensions) return errors;

  for (const dim of APPRAISAL_DIMENSIONS) {
    const exp = expected.dimensions[dim];
    if (exp !== undefined) {
      const act = actual[dim];
      const magnitude = Math.abs(act - exp);
      if (magnitude > 0) {
        errors.push({ dimension: dim, expected: exp, actual: act, magnitude });
      }
    }
  }
  return errors;
}

/**
 * Create an {@link AfferentTransducer}. Each `transduce`:
 *
 * 1. Run every check on the input.
 * 2. Apply gain hooks.
 * 3. Compare with the expectation; add the mean error magnitude to conflict.
 * 4. Apply interaction rules.
 * 5. Draft.
 * 6. Route the drafts.
 *
 * Steps 1–4 clamp dimensions to [0,1].
 */
export function createAfferentTransducer<TRaw>(
  config: AfferentTransducerConfig<TRaw>,
): AfferentTransducer<TRaw> {
  let drafts: SignalDraft[] = [];

  return {
    transduce(input: TRaw): AppraisalSignals {
      const raw: Record<string, number> = {};
      for (const check of config.checks) {
        raw[check.dimension] = clamp(check.check(input), 0, 1);
      }

      const dimensions = {} as Record<AppraisalDimension, number>;
      for (const dim of APPRAISAL_DIMENSIONS) {
        dimensions[dim] = raw[dim] ?? 0;
      }

      if (config.gainHooks) {
        for (const hook of config.gainHooks) {
          dimensions[hook.dimension] = clamp(
            dimensions[hook.dimension] * hook.gain,
            0,
            1,
          );
        }
      }

      let appraisalErrors: AppraisalError[] = [];
      if (config.expectation) {
        const expected = config.expectation.expect(input);
        appraisalErrors = computeAppraisalErrors(dimensions, expected);
        if (appraisalErrors.length > 0) {
          const avgError =
            appraisalErrors.reduce((s, e) => s + e.magnitude, 0) /
            appraisalErrors.length;
          dimensions['conflict'] = clamp(
            dimensions['conflict'] + avgError,
            0,
            1,
          );
        }
      }

      if (config.interactions) {
        for (const rule of config.interactions) {
          dimensions[rule.target] = clamp(
            rule.interact(dimensions[rule.source], dimensions[rule.target]),
            0,
            1,
          );
        }
      }

      drafts = config.draftStrategy.draft(dimensions);

      const signals = config.router.route(drafts);
      return { ...signals, appraisalErrors };
    },

    get lastDrafts(): readonly SignalDraft[] {
      return drafts;
    },
  };
}

/** Wrap each draft as a Pandemonium bid with its profile salience as strength. */
export function draftsAsBids(
  drafts: readonly SignalDraft[],
): Bid<SignalDraft>[] {
  return drafts.map((draft) => ({
    output: draft,
    strength: draft.profile.salience,
  }));
}

/**
 * Strength-weighted mean of the surviving drafts' profiles.
 * Equal weights when the strengths sum to 0.
 */
function blendProfiles(bids: readonly Bid<SignalDraft>[]): AppraisalProfile {
  const total = bids.reduce((sum, bid) => sum + bid.strength, 0);
  const dimensions = {} as Record<AppraisalDimension, number>;
  for (const dim of APPRAISAL_DIMENSIONS) {
    dimensions[dim] = 0;
  }
  let salience = 0;

  for (const bid of bids) {
    const weight = total > 0 ? bid.strength / total : 1 / bids.length;
    const profile = bid.output.profile;
    for (const dim of APPRAISAL_DIMENSIONS) {
      dimensions[dim] += weight * profile.dimensions[dim];
    }
    salience += weight * profile.salience;
  }

  return { dimensions, salience };
}

/**
 * Router that resolves drafts by Pandemonium competition: `strategy`
 * selects among {@link draftsAsBids}, and the resolved profile is the
 * survivors' strength-weighted mean. `winnerTakeAll()` routes the
 * highest-salience draft; `softmax(t)` blends all, favouring it more as
 * `t` falls. Without a strategy all drafts survive, weighted by salience.
 * No survivors: empty signals.
 *
 * Emits one phasic drive of `(value - 0.5) * 0.4` per mapped dimension:
 * valence → dopamine, arousal → norepinephrine, novelty → acetylcholine,
 * goal-relevance → serotonin. Conflict has no channel. Demon modifiers
 * carry all five resolved values.
 */
export function createDefaultSignalRouter(
  strategy?: InhibitionStrategy<SignalDraft>,
): SignalRouter {
  const dimensionToChannel: Record<string, ModulatorChannel> = {
    valence: 'dopamine',
    arousal: 'norepinephrine',
    novelty: 'acetylcholine',
    'goal-relevance': 'serotonin',
  };

  return {
    route(drafts: SignalDraft[]): AppraisalSignals {
      const bids = draftsAsBids(drafts);
      const selected = strategy ? strategy.select(bids) : bids;

      if (selected.length === 0) {
        return {
          drives: [],
          salience: 0,
          demonModifiers: {},
          appraisalErrors: [],
        };
      }

      const profile = blendProfiles(selected);

      const drives: ModulatorDrive[] = [];
      const demonModifiers: Record<string, number> = {};

      for (const dim of APPRAISAL_DIMENSIONS) {
        const value = profile.dimensions[dim];
        const channel = dimensionToChannel[dim];

        if (channel) {
          drives.push({
            channel,
            magnitude: (value - 0.5) * 0.4,
            mode: 'phasic',
            source: `transducer:${dim}`,
          });
        }

        demonModifiers[dim] = value;
      }

      return {
        drives,
        salience: profile.salience,
        demonModifiers,
        appraisalErrors: [],
        profile,
      };
    },
  };
}

/** Wrap `content` as a broadcast with the signals' salience. */
export function appraisalAsBroadcast<T>(
  content: T,
  signals: AppraisalSignals,
  source: string,
): Broadcast<T> {
  return {
    content,
    source,
    salience: signals.salience,
  };
}

/**
 * Wrap `demon` so each bid's strength is multiplied by `getModifiers()[key]`
 * (1 if absent), clamped to [0,1]. Reads the modifiers on every `evaluate`.
 */
export function appraisalModulatedDemon<I, O>(
  demon: Demon<I, O>,
  getModifiers: () => Record<string, number>,
  key: string,
): Demon<I, O> {
  return {
    evaluate(input: I): Bid<O> {
      const bid = demon.evaluate(input);
      const modifiers = getModifiers();
      const modifier = modifiers[key] ?? 1;
      return {
        output: bid.output,
        strength: clamp(bid.strength * modifier, 0, 1),
      };
    },
  };
}

/** Salience clamped to [0,1], as a Memory Consolidation encoding priority. */
export function appraisalToEncodingPriority(signals: AppraisalSignals): number {
  return clamp(signals.salience, 0, 1);
}

/**
 * Convert a profile to a somatic marker. Valence maps [0,1] to [-1,1] as
 * `2 * valence - 1`; arousal and goal-relevance copy; novelty and conflict
 * drop.
 */
export function appraisalToSomaticMarker(
  profile: AppraisalProfile,
): SomaticMarker {
  return {
    valence: 2 * profile.dimensions['valence'] - 1,
    arousal: profile.dimensions['arousal'],
    goalRelevance: profile.dimensions['goal-relevance'],
  };
}

/**
 * Report the latest drafts as an Observer self-report. Confidence is their
 * mean salience (0 with no drafts); the timestamp comes from `clock`.
 */
export function draftsAsSelfReport(
  transducer: AfferentTransducer<unknown>,
  clock: () => number = Date.now,
): SelfReport<SignalDraft[]> {
  const drafts = transducer.lastDrafts;
  const avgSalience =
    drafts.length > 0
      ? drafts.reduce((s, d) => s + d.profile.salience, 0) / drafts.length
      : 0;
  return {
    content: [...drafts],
    source: 'afferent-transducer',
    timestamp: clock(),
    confidence: avgSalience,
  };
}

/**
 * Create a gain hook for `dimensionId`, starting at 1, and a Dial gain
 * function that sets it to `0.5 + effective level` of `channel`, in
 * [0.5, 1.5].
 */
export function attentionGainForDimension(
  dimensionId: AppraisalDimension,
  channel: ModulatorChannel,
): { gainHook: TransductionGainHook; gainFunction: GainFunction } {
  const hook: TransductionGainHook = {
    dimension: dimensionId,
    gain: 1.0,
  };

  const gainFunction: GainFunction = {
    channel,
    targetParam: `transducer.${dimensionId}.gain`,
    apply(effectiveLevel: number): void {
      hook.gain = 0.5 + effectiveLevel;
    },
  };

  return { gainHook: hook, gainFunction };
}

/** Arousal minus `(goal-relevance - 0.5) * 0.3`: suppressed above 0.5, raised below. */
export function goalRelevanceSuppressesArousal(): InteractionRule {
  return {
    source: 'goal-relevance',
    target: 'arousal',
    interact(sourceValue: number, targetValue: number): number {
      const suppression = (sourceValue - 0.5) * 0.3;
      return targetValue - suppression;
    },
  };
}

/** Arousal plus `(conflict - 0.5) * 0.3`: boosted above 0.5, lowered below. */
export function conflictBoostsArousal(): InteractionRule {
  return {
    source: 'conflict',
    target: 'arousal',
    interact(sourceValue: number, targetValue: number): number {
      const boost = (sourceValue - 0.5) * 0.3;
      return targetValue + boost;
    },
  };
}

/**
 * Return two drafts, subcortical first:
 * - subcortical: arousal × 1.3, goal-relevance × 0.5, latency 12
 * - cortical: goal-relevance × 1.3, arousal × 0.7, latency 120
 *
 * Latencies in ms follow the thalamo-amygdala and thalamo-cortical routes.
 * The cortical draft has the higher salience whenever arousal and
 * goal-relevance are both above 0.
 */
export function dualRouteDraftStrategy(): DraftStrategy {
  return {
    draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[] {
      const subcortical: Record<AppraisalDimension, number> = { ...dimensions };
      subcortical['arousal'] = clamp(dimensions['arousal'] * 1.3, 0, 1);
      subcortical['goal-relevance'] = clamp(
        dimensions['goal-relevance'] * 0.5,
        0,
        1,
      );

      const cortical: Record<AppraisalDimension, number> = { ...dimensions };
      cortical['goal-relevance'] = clamp(
        dimensions['goal-relevance'] * 1.3,
        0,
        1,
      );
      cortical['arousal'] = clamp(dimensions['arousal'] * 0.7, 0, 1);

      return [
        {
          profile: buildProfile(subcortical),
          route: 'subcortical',
          latency: 12,
        },
        {
          profile: buildProfile(cortical),
          route: 'cortical',
          latency: 120,
        },
      ];
    },
  };
}
