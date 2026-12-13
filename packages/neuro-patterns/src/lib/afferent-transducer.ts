import type { Broadcast } from './global-workspace.js';
import type { SelfReport } from './heterophenomenological-observer.js';
import type {
  GainFunction,
  ModulatorChannel,
  ModulatorDrive,
} from './neuromodulatory-dial.js';
import type { SomaticMarker } from './memory-consolidation.js';
import type { Bid, Demon, InhibitionStrategy } from './pandemonium.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * The five appraisal dimensions derived from nucleus-to-modulator
 * projection pathways:
 *
 * - **valence**: BLA appetitive/aversive tagging (BLA -> VTA -> DA)
 * - **arousal**: CeA autonomic drive (CeA -> LC -> NE)
 * - **novelty**: BLA/hippocampal mismatch signal (BLA -> NBM -> ACh)
 * - **goal-relevance**: OFC reward/punishment prediction (OFC -> DRN -> 5-HT)
 * - **conflict**: dACC conflict monitoring (dACC -> salience network)
 *
 * These are hard-to-vary because each maps to an identifiable nucleus
 * with a known projection target. Remove any one and you sever a
 * specific modulatory pathway.
 *
 * Every dimension is a scalar in [0,1]. Valence runs from 0 (aversive)
 * through 0.5 (neutral) to 1 (appetitive). `SomaticMarker.valence` uses
 * [-1, 1]; {@link appraisalToSomaticMarker} converts.
 */
export type AppraisalDimension =
  | 'valence'
  | 'arousal'
  | 'novelty'
  | 'goal-relevance'
  | 'conflict';

/** All five dimensions as an array for iteration. */
export const APPRAISAL_DIMENSIONS: readonly AppraisalDimension[] = [
  'valence',
  'arousal',
  'novelty',
  'goal-relevance',
  'conflict',
] as const;

/**
 * A pure function evaluator for a single appraisal dimension.
 *
 * Anti-Cartesian constraint: each check has access ONLY to the raw
 * input and its own dimension. NO access to other checks' outputs.
 * Cross-dimension interaction is handled separately by InteractionRules
 * AFTER all checks have completed independently.
 *
 * Maps to parallel sensory evaluation pathways:
 * LGN magno/parvo/konio (Merigan & Maunsell 1993),
 * amygdala subcortical route (LeDoux 1996).
 */
export interface TransductionCheck<TRaw> {
  /** Which dimension this check evaluates. */
  dimension: AppraisalDimension;
  /** Pure evaluation: raw input -> scalar in [0,1]. */
  check(input: TRaw): number;
}

/**
 * Multi-dimensional output vector from appraisal.
 * Immutable once computed — downstream consumers receive a snapshot.
 *
 * Maps to the integrated output of the amygdala-insula-OFC circuit
 * (Pessoa & Adolphs 2010, Craig 2009).
 */
export interface AppraisalProfile {
  /** Scalar value per dimension, all in [0,1]. Valence 0.5 is neutral. */
  readonly dimensions: Readonly<Record<AppraisalDimension, number>>;
  /** Computed aggregate salience: arousal * goal-relevance (salience network gate). */
  readonly salience: number;
}

/**
 * One candidate interpretation of the input.
 *
 * The {@link DraftStrategy} emits the drafts; the {@link SignalRouter}
 * resolves them. {@link createDefaultSignalRouter} resolves them by
 * Pandemonium competition: {@link draftsAsBids} plus an
 * `InhibitionStrategy`.
 *
 * Maps to dual-route processing: fast subcortical (LeDoux 1996)
 * vs slow cortical (Ochsner & Gross 2005).
 */
export interface SignalDraft {
  /** The appraisal profile for this draft. */
  profile: AppraisalProfile;
  /** Identifier for the processing route (e.g., 'subcortical', 'cortical'). */
  route: string;
  /**
   * Relative latency of the route. The default router ignores it;
   * an `InhibitionStrategy` may score on it.
   */
  latency: number;
}

/**
 * Generates SignalDraft[] from dimension values.
 *
 * The draft count is each strategy's own contract; the transducer does
 * not check it. A single draft leaves the router nothing to resolve
 * (the Singleton Interpretation anti-pattern).
 */
export interface DraftStrategy {
  /** Generate candidate interpretations from a set of dimension values. */
  draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[];
}

/**
 * A prediction about the appraisal profile for an upcoming input.
 *
 * Implements Deutsch's transduction-as-prediction: sensory processing
 * is always theory-laden (massive corticothalamic feedback).
 * The brain predicts what appraisal dimensions SHOULD look like;
 * deviations become appraisal errors that feed back into the
 * conflict dimension.
 */
export interface AppraisalExpectation<TRaw> {
  /** Generate expected dimension values from context. */
  expect(context: TRaw): Partial<AppraisalProfile>;
}

/**
 * A detected discrepancy between predicted and actual appraisal.
 *
 * `actual` is the check output after gain hooks. In the same
 * `transduce` call the mean error magnitude is added to the conflict
 * dimension before interaction rules run, so a rule with source
 * 'conflict' reads error-derived conflict.
 *
 * Maps to prediction error signals in sensory cortex
 * (Rao & Ballard 1999, Feldman & Friston 2010).
 */
export interface AppraisalError {
  /** Which dimension had the mismatch. */
  dimension: AppraisalDimension;
  /** What was predicted. */
  expected: number;
  /** What was actually computed. */
  actual: number;
  /** Absolute difference. */
  magnitude: number;
}

/**
 * Dimension-to-dimension reappraisal rule.
 *
 * Models PFC top-down control over amygdala evaluation
 * (Ochsner & Gross 2005). Applied AFTER independent checks,
 * gain hooks and appraisal-error feedback, BEFORE draft generation.
 * Rules run in array order; each reads the values earlier rules wrote.
 */
export interface InteractionRule {
  /** Which dimension drives the interaction. */
  source: AppraisalDimension;
  /** Which dimension is modified. */
  target: AppraisalDimension;
  /** Compute new target value given source and current target values. */
  interact(sourceValue: number, targetValue: number): number;
}

/**
 * Bidirectional coupling between Dial and Transducer.
 *
 * The Dial modulates transducer sensitivity (top-down gain control),
 * and the transducer drives the Dial (bottom-up stimulus-driven signals).
 * This coupling is load-bearing per Dennett's analysis — removing it
 * makes transduction static.
 *
 * Maps to thalamic gating (Sherman & Guillery 2002),
 * V1 attention modulation (Reynolds & Heeger 2009).
 */
export interface TransductionGainHook {
  /** Which dimension's sensitivity is modulated. */
  dimension: AppraisalDimension;
  /** Current gain multiplier — applied to check output before profile assembly. */
  gain: number;
}

/**
 * The output bundle: everything downstream patterns need.
 *
 * This is the composition interface — the transducer's entire
 * contribution to the system is mediated through this type.
 */
export interface AppraisalSignals {
  /** Drives for the Neuromodulatory Dial (one per mapped dimension). */
  drives: ModulatorDrive[];
  /** Aggregate salience for GW broadcast submission. */
  salience: number;
  /** Per-dimension modifiers for Pandemonium demon strengths. */
  demonModifiers: Record<string, number>;
  /** Errors between predicted and actual appraisal (empty if no expectation). */
  appraisalErrors: AppraisalError[];
  /**
   * The profile the router resolved the drafts to.
   * {@link createDefaultSignalRouter} sets it whenever a draft survives.
   */
  profile?: AppraisalProfile;
}

/**
 * Maps SignalDraft[] to AppraisalSignals: resolves the drafts to the
 * signals downstream patterns consume.
 */
export interface SignalRouter {
  /** Convert drafts to pattern-native signals. */
  route(drafts: SignalDraft[]): AppraisalSignals;
}

/** Full configuration for the Afferent Transducer. */
export interface AfferentTransducerConfig<TRaw> {
  /** Independent dimension checks (one per dimension). */
  checks: TransductionCheck<TRaw>[];
  /** Strategy for generating multiple drafts. */
  draftStrategy: DraftStrategy;
  /** Maps drafts to pattern-native signals. */
  router: SignalRouter;
  /** Optional: dimension interaction rules (reappraisal). */
  interactions?: InteractionRule[];
  /** Optional: predictions for error detection. */
  expectation?: AppraisalExpectation<TRaw>;
  /** Optional: Dial-to-Transducer gain hooks. */
  gainHooks?: TransductionGainHook[];
}

/**
 * The Afferent Transducer controller.
 *
 * A mechanical translator from raw input to pattern-native signals.
 * NOT a comprehending evaluator — each dimension is computed
 * independently, the draft strategy emits candidate interpretations,
 * and the router resolves them.
 *
 * Maps to thalamic relay + amygdala-insula-OFC appraisal circuit
 * (Scherer 2009, Lazarus 1991, Damasio 1994).
 */
export interface AfferentTransducer<TRaw> {
  /** Transduce raw input into pattern-native signals. */
  transduce(input: TRaw): AppraisalSignals;
  /** The drafts from the most recent transduction (for Observer composition). */
  readonly lastDrafts: readonly SignalDraft[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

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

// ---------------------------------------------------------------------------
// Factory: AfferentTransducer
// ---------------------------------------------------------------------------

/**
 * Create an {@link AfferentTransducer} from configuration.
 *
 * The transduction cycle:
 * 1. Run all checks independently (anti-Cartesian: no cross-access)
 * 2. Apply gain hooks (Dial → Transducer sensitivity modulation)
 * 3. Compute appraisal errors against the expectation (if provided)
 *    and add their mean magnitude to conflict
 * 4. Apply interaction rules (PFC reappraisal)
 * 5. Generate drafts (DraftStrategy)
 * 6. Route drafts to pattern-native signals (SignalRouter)
 */
export function createAfferentTransducer<TRaw>(
  config: AfferentTransducerConfig<TRaw>,
): AfferentTransducer<TRaw> {
  let drafts: SignalDraft[] = [];

  return {
    transduce(input: TRaw): AppraisalSignals {
      // 1. Run all checks independently
      const raw: Record<string, number> = {};
      for (const check of config.checks) {
        raw[check.dimension] = clamp(check.check(input), 0, 1);
      }

      // Fill missing dimensions with 0
      const dimensions = {} as Record<AppraisalDimension, number>;
      for (const dim of APPRAISAL_DIMENSIONS) {
        dimensions[dim] = raw[dim] ?? 0;
      }

      // 2. Apply gain hooks
      if (config.gainHooks) {
        for (const hook of config.gainHooks) {
          dimensions[hook.dimension] = clamp(
            dimensions[hook.dimension] * hook.gain,
            0,
            1,
          );
        }
      }

      // 3. Feed conflict from appraisal errors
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

      // 4. Apply interaction rules
      if (config.interactions) {
        for (const rule of config.interactions) {
          dimensions[rule.target] = clamp(
            rule.interact(dimensions[rule.source], dimensions[rule.target]),
            0,
            1,
          );
        }
      }

      // 5. Generate drafts
      drafts = config.draftStrategy.draft(dimensions);

      // 6. Route drafts to signals
      const signals = config.router.route(drafts);
      return { ...signals, appraisalErrors };
    },

    get lastDrafts(): readonly SignalDraft[] {
      return drafts;
    },
  };
}

// ---------------------------------------------------------------------------
// Default signal router
// ---------------------------------------------------------------------------

/**
 * Transducer -> Pandemonium: wrap each draft as a bid.
 * Bid strength is the draft's profile salience.
 */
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
 * Default router: resolves the drafts by Pandemonium competition, then
 * maps the resolved profile to signals.
 *
 * Resolution: {@link draftsAsBids} turns the drafts into bids, `strategy`
 * selects the survivors, and the resolved profile is the survivors'
 * strength-weighted mean. `winnerTakeAll()` routes the single
 * highest-salience draft; `softmax(temperature)` blends all drafts,
 * weighting the highest-salience draft more as temperature falls.
 * Without a strategy every draft survives and the weights are the
 * drafts' saliences. A strategy that returns no bids yields empty signals.
 *
 * Under {@link dualRouteDraftStrategy} the cortical draft has the higher
 * salience whenever arousal and goal-relevance are both above 0.
 *
 * Dimension-to-drive mapping, based on neuroanatomical projections:
 * - valence -> DA (BLA -> VTA)
 * - arousal -> NE (CeA -> LC)
 * - novelty -> ACh (BLA -> NBM, Yu & Dayan 2005)
 * - goal-relevance -> 5-HT (OFC -> DRN)
 *
 * Each mapped dimension emits a phasic drive of (value - 0.5) * 0.4,
 * so 0.5 is the neutral point of all four. Demon modifiers carry the
 * resolved value of all five dimensions.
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

// ---------------------------------------------------------------------------
// Composition bridge functions
// ---------------------------------------------------------------------------

/**
 * Transducer -> Global Workspace: wrap appraisal signals as a broadcast.
 *
 * Maps to salience network (aI + dACC) gating workspace access
 * (Menon & Uddin 2010).
 */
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
 * Transducer -> Pandemonium: wrap a demon with appraisal-based modifiers.
 *
 * The demon's bid strength is scaled by the specified dimension modifier.
 * Maps to BLA -> ventral striatum / OFC -> action selection
 * (Pessoa & Adolphs 2010).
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

/**
 * Transducer -> Memory Consolidation: convert salience to a scalar
 * encoding priority. The scalar carries no valence;
 * {@link appraisalToSomaticMarker} keeps it.
 *
 * Maps to BLA -> hippocampus emotional tagging (McGaugh 2004).
 */
export function appraisalToEncodingPriority(signals: AppraisalSignals): number {
  return clamp(signals.salience, 0, 1);
}

/**
 * Transducer -> Memory Consolidation: convert an appraisal profile to a
 * somatic marker.
 *
 * - valence: appraisal [0,1] with 0.5 neutral -> marker [-1, 1] with
 *   0 neutral, as `2 * valence - 1`
 * - arousal: copied
 * - goalRelevance: the 'goal-relevance' dimension, copied
 *
 * Novelty and conflict have no marker axis.
 *
 * Maps to BLA -> hippocampus emotional tagging (McGaugh 2004).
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
 * Transducer -> Observer: expose drafts as a self-report for divergence detection.
 * Confidence is the drafts' mean salience; the timestamp comes from `clock`.
 *
 * Maps to anterior insula + dACC metacognitive evaluation
 * (Craig 2009, Fleming & Dolan 2012).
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
 * Dial -> Transducer: create a gain function that modulates
 * a specific transduction dimension's sensitivity.
 *
 * Maps to thalamic gating (Sherman & Guillery 2002),
 * V1 attention modulation (Reynolds & Heeger 2009).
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
      // Map modulator level to gain: 0.5 + effective (range [0.5, 1.5])
      hook.gain = 0.5 + effectiveLevel;
    },
  };

  return { gainHook: hook, gainFunction };
}

// ---------------------------------------------------------------------------
// Interaction rule factories
// ---------------------------------------------------------------------------

/**
 * Goal-relevance suppresses arousal: OFC -> amygdala top-down control.
 *
 * When goal-relevance is high, arousal is dampened (regulated).
 * Maps to cognitive reappraisal (Ochsner & Gross 2005).
 */
export function goalRelevanceSuppressesArousal(): InteractionRule {
  return {
    source: 'goal-relevance',
    target: 'arousal',
    interact(sourceValue: number, targetValue: number): number {
      // High goal-relevance suppresses arousal
      const suppression = (sourceValue - 0.5) * 0.3;
      return targetValue - suppression;
    },
  };
}

/**
 * Conflict boosts arousal: dACC -> CeA conflict-driven alerting.
 *
 * When conflict is high, arousal increases (alerting response).
 * Maps to ACC conflict monitoring (Botvinick et al. 2001).
 */
export function conflictBoostsArousal(): InteractionRule {
  return {
    source: 'conflict',
    target: 'arousal',
    interact(sourceValue: number, targetValue: number): number {
      // High conflict boosts arousal
      const boost = (sourceValue - 0.5) * 0.3;
      return targetValue + boost;
    },
  };
}

// ---------------------------------------------------------------------------
// Draft strategy factories
// ---------------------------------------------------------------------------

/**
 * Dual-route draft strategy: subcortical (fast, arousal-biased)
 * + cortical (slow, goal-weighted) routes.
 *
 * Maps to LeDoux's (1996) dual route: thalamus -> amygdala (fast, ~12ms)
 * vs thalamus -> cortex -> amygdala (slow, ~120ms).
 *
 * Contract: returns exactly 2 drafts, subcortical first, so the router
 * always has two interpretations to resolve.
 */
export function dualRouteDraftStrategy(): DraftStrategy {
  return {
    draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[] {
      // Subcortical route: fast, arousal-biased
      // Amplifies arousal, reduces goal-relevance (no PFC involvement)
      const subcortical: Record<AppraisalDimension, number> = { ...dimensions };
      subcortical['arousal'] = clamp(dimensions['arousal'] * 1.3, 0, 1);
      subcortical['goal-relevance'] = clamp(
        dimensions['goal-relevance'] * 0.5,
        0,
        1,
      );

      // Cortical route: slow, goal-weighted
      // Amplifies goal-relevance, moderates arousal (PFC reappraisal)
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
