import type { NeuralPattern } from './neural-pattern.js';
import type { ModulatorDrive, ModulatorChannel, GainFunction } from './neuromodulatory-dial.js';
import type { Demon, Bid } from './pandemonium.js';
import type { Broadcast } from './global-workspace.js';
import type { SelfReport } from './heterophenomenological-observer.js';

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
  /** Scalar value per dimension, all in [0,1]. */
  readonly dimensions: Readonly<Record<AppraisalDimension, number>>;
  /** Computed aggregate salience: arousal * goal-relevance (salience network gate). */
  readonly salience: number;
}

/**
 * One candidate interpretation of the input.
 *
 * Multiple drafts enforce the anti-Cartesian constraint:
 * the transducer does NOT commit to a single interpretation.
 * Resolution happens downstream (Pandemonium/GW).
 *
 * Maps to dual-route processing: fast subcortical (LeDoux 1996)
 * vs slow cortical (Ochsner & Gross 2005).
 */
export interface SignalDraft {
  /** The appraisal profile for this draft. */
  profile: AppraisalProfile;
  /** Identifier for the processing route (e.g., 'subcortical', 'cortical'). */
  route: string;
  /** Relative latency — lower values arrive first. */
  latency: number;
}

/**
 * Generates SignalDraft[] from dimension values.
 * Must produce >= 2 drafts to prevent the Singleton Interpretation
 * anti-pattern (Dennett's condition).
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
 * Error feeds back into the conflict dimension on subsequent ticks.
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
 * (Ochsner & Gross 2005). Applied AFTER independent checks
 * but BEFORE draft generation.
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
}

/**
 * Maps SignalDraft[] to AppraisalSignals.
 * Pure mapping function — no interpretation.
 *
 * The default router uses the first (lowest-latency) draft,
 * but custom routers could merge or weight multiple drafts.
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
 * independently, multiple drafts prevent premature commitment,
 * and resolution happens downstream.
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
  dimensions: Record<AppraisalDimension, number>
): AppraisalProfile {
  return {
    dimensions: { ...dimensions },
    salience: clamp(dimensions['arousal'] * dimensions['goal-relevance'], 0, 1),
  };
}

function computeAppraisalErrors(
  actual: Record<AppraisalDimension, number>,
  expected: Partial<AppraisalProfile>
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
 * 3. Apply interaction rules (PFC reappraisal)
 * 4. Feed conflict from appraisal errors (if expectation provided)
 * 5. Generate multiple drafts (DraftStrategy)
 * 6. Route drafts to pattern-native signals (SignalRouter)
 */
export function createAfferentTransducer<TRaw>(
  config: AfferentTransducerConfig<TRaw>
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
            1
          );
        }
      }

      // 3. Apply interaction rules
      if (config.interactions) {
        for (const rule of config.interactions) {
          dimensions[rule.target] = clamp(
            rule.interact(dimensions[rule.source], dimensions[rule.target]),
            0,
            1
          );
        }
      }

      // 4. Feed conflict from appraisal errors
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
            1
          );
        }
      }

      // 5. Generate multiple drafts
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
 * Default dimension-to-drive mapping based on neuroanatomical projections:
 * - valence -> DA (BLA -> VTA)
 * - arousal -> NE (CeA -> LC)
 * - novelty -> ACh (BLA -> NBM, Yu & Dayan 2005)
 * - goal-relevance -> 5-HT (OFC -> DRN)
 *
 * Uses the first (lowest-latency) draft for routing.
 */
export function createDefaultSignalRouter(): SignalRouter {
  const dimensionToChannel: Record<string, ModulatorChannel> = {
    valence: 'dopamine',
    arousal: 'norepinephrine',
    novelty: 'acetylcholine',
    'goal-relevance': 'serotonin',
  };

  return {
    route(drafts: SignalDraft[]): AppraisalSignals {
      if (drafts.length === 0) {
        return {
          drives: [],
          salience: 0,
          demonModifiers: {},
          appraisalErrors: [],
        };
      }

      // Sort by latency, use first (fastest) draft for primary routing
      const sorted = [...drafts].sort((a, b) => a.latency - b.latency);
      const primary = sorted[0];

      const drives: ModulatorDrive[] = [];
      const demonModifiers: Record<string, number> = {};

      for (const dim of APPRAISAL_DIMENSIONS) {
        const value = primary.profile.dimensions[dim];
        const channel = dimensionToChannel[dim];

        if (channel) {
          // Map dimension value to a drive relative to neutral (0.5)
          drives.push({
            channel,
            magnitude: (value - 0.5) * 0.4,
            mode: 'phasic',
            source: `transducer:${dim}`,
          });
        }

        // All dimensions contribute demon modifiers
        demonModifiers[dim] = value;
      }

      return {
        drives,
        salience: primary.profile.salience,
        demonModifiers,
        appraisalErrors: [],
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
  source: string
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
  key: string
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
 * Transducer -> Memory Consolidation: convert salience to encoding priority.
 *
 * Maps to BLA -> hippocampus emotional tagging (McGaugh 2004).
 */
export function appraisalToEncodingPriority(signals: AppraisalSignals): number {
  return clamp(signals.salience, 0, 1);
}

/**
 * Transducer -> Observer: expose drafts as a self-report for divergence detection.
 *
 * Maps to anterior insula + dACC metacognitive evaluation
 * (Craig 2009, Fleming & Dolan 2012).
 */
export function draftsAsSelfReport(
  transducer: AfferentTransducer<unknown>
): SelfReport<SignalDraft[]> {
  const drafts = transducer.lastDrafts;
  const avgSalience =
    drafts.length > 0
      ? drafts.reduce((s, d) => s + d.profile.salience, 0) / drafts.length
      : 0;
  return {
    content: [...drafts],
    source: 'afferent-transducer',
    timestamp: Date.now(),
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
  channel: ModulatorChannel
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
 * Always produces exactly 2 drafts, satisfying Dennett's Multiple Drafts
 * requirement and preventing the Singleton Interpretation anti-pattern.
 */
export function dualRouteDraftStrategy(): DraftStrategy {
  return {
    draft(dimensions: Record<AppraisalDimension, number>): SignalDraft[] {
      // Subcortical route: fast, arousal-biased
      // Amplifies arousal, reduces goal-relevance (no PFC involvement)
      const subcortical = { ...dimensions };
      subcortical['arousal'] = clamp(dimensions['arousal'] * 1.3, 0, 1);
      subcortical['goal-relevance'] = clamp(
        dimensions['goal-relevance'] * 0.5,
        0,
        1
      );

      // Cortical route: slow, goal-weighted
      // Amplifies goal-relevance, moderates arousal (PFC reappraisal)
      const cortical = { ...dimensions };
      cortical['goal-relevance'] = clamp(
        dimensions['goal-relevance'] * 1.3,
        0,
        1
      );
      cortical['arousal'] = clamp(dimensions['arousal'] * 0.7, 0, 1);

      return [
        {
          profile: buildProfile(
            subcortical as Record<AppraisalDimension, number>
          ),
          route: 'subcortical',
          latency: 12,
        },
        {
          profile: buildProfile(
            cortical as Record<AppraisalDimension, number>
          ),
          route: 'cortical',
          latency: 120,
        },
      ];
    },
  };
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type AfferentTransducerParticipants =
  | 'transductionCheck'
  | 'appraisalProfile'
  | 'signalDraft'
  | 'draftStrategy'
  | 'interactionRule'
  | 'signalRouter'
  | 'afferentTransducer';

/** Pattern descriptor for the Afferent Transducer architecture. */
export const AFFERENT_TRANSDUCER: NeuralPattern<AfferentTransducerParticipants> =
  {
    name: 'Afferent Transducer',
    intent:
      'Translate raw environmental input into pattern-native signals (drives, saliences, demon modifiers) through independent dimension checks, multiple candidate drafts, and neuroanatomically grounded routing \u2014 the boundary between world and cognitive architecture.',
    motivation:
      'Every pattern in the catalog assumes inputs arrive in the system\u2019s native signal format: ModulatorDrives for the Dial, salience scores for the Global Workspace, bid strengths for Pandemonium. But nothing translates raw experience into those signals. Each application solves this independently, pushing the translation burden to callers through generic type parameters. The Afferent Transducer fills this structural gap by providing a principled, anti-Cartesian translation layer: independent dimension checks (no cross-access), multiple candidate drafts (no premature commitment), and neuroanatomically grounded routing (dimension \u2192 modulator mappings derived from identifiable projection pathways). The contribution is novel constraint, not novel mechanism \u2014 the transducer enforces anti-Cartesian discipline at the sensory boundary.',
    participants: {
      transductionCheck: {
        name: 'TransductionCheck',
        role: 'A pure function evaluator for a single appraisal dimension. Has access ONLY to the raw input \u2014 no cross-dimension access. This isolation is the anti-Cartesian invariant: no check can build a global interpretation. Maps to parallel sensory evaluation pathways (LGN pathways, amygdala subcortical route).',
      },
      appraisalProfile: {
        name: 'AppraisalProfile',
        role: 'Multi-dimensional output vector with one scalar per dimension plus an aggregate salience score. Immutable once computed. Maps to the integrated output of the amygdala-insula-OFC circuit (Pessoa & Adolphs 2010).',
      },
      signalDraft: {
        name: 'SignalDraft',
        role: 'One candidate interpretation of the input, carrying a profile, route identifier, and latency. Multiple drafts prevent the Singleton Interpretation anti-pattern. Maps to dual-route processing: fast subcortical vs slow cortical (LeDoux 1996).',
      },
      draftStrategy: {
        name: 'DraftStrategy',
        role: 'Generates SignalDraft[] from dimension values. Must produce \u22652 drafts to enforce the Multiple Drafts requirement (Dennett). The dualRouteDraftStrategy factory models the subcortical/cortical dual route.',
      },
      interactionRule: {
        name: 'InteractionRule',
        role: 'Dimension-to-dimension reappraisal rule, applied AFTER independent checks but BEFORE draft generation. Models PFC top-down control over amygdala evaluation (Ochsner & Gross 2005). Same structure as CrossChannelRule in the Dial.',
      },
      signalRouter: {
        name: 'SignalRouter',
        role: 'Maps SignalDraft[] to AppraisalSignals (the composition interface). Pure mapping with no interpretation \u2014 converts dimension values to typed ModulatorDrives, salience scores, and demon modifiers. Maps to efferent projection from appraisal nuclei to modulatory targets.',
      },
      afferentTransducer: {
        name: 'AfferentTransducer',
        role: 'Orchestrates the transduction cycle: checks \u2192 gain hooks \u2192 interaction rules \u2192 error detection \u2192 draft generation \u2192 signal routing. Strictly a mechanical translator \u2014 NOT a comprehending evaluator. Maps to thalamic relay + amygdala-insula-OFC appraisal circuit (Scherer 2009, Lazarus 1991).',
      },
    },
    collaborations: [
      {
        between: ['afferentTransducer', 'transductionCheck'],
        description:
          'The transducer runs all checks independently on the raw input, collecting one scalar per dimension. Checks have no cross-access.',
      },
      {
        between: ['afferentTransducer', 'interactionRule'],
        description:
          'After independent checks, the transducer applies interaction rules for dimension-dimension reappraisal (e.g., goal-relevance suppresses arousal).',
      },
      {
        between: ['afferentTransducer', 'draftStrategy'],
        description:
          'The transducer delegates draft generation to the strategy, which produces multiple candidate interpretations from the dimension values.',
      },
      {
        between: ['afferentTransducer', 'signalRouter'],
        description:
          'The transducer passes drafts to the router, which produces the final AppraisalSignals bundle for downstream consumption.',
      },
      {
        between: ['signalDraft', 'appraisalProfile'],
        description:
          'Each draft carries an appraisal profile \u2014 the multi-dimensional evaluation that the router converts to pattern-native signals.',
      },
    ],
    consequences: {
      benefits: [
        'Fills the structural gap between raw input and pattern-native signals \u2014 no more ad-hoc translation in every application.',
        'Anti-Cartesian by construction: independent checks prevent global interpretation; multiple drafts prevent premature commitment.',
        'Neuroanatomically grounded dimension-to-modulator routing (BLA\u2192VTA=DA, CeA\u2192LC=NE, BLA\u2192NBM=ACh, OFC\u2192DRN=5-HT) makes the mapping hard-to-vary.',
        'Bidirectional Dial coupling: the transducer drives the Dial (bottom-up) and the Dial modulates transducer sensitivity (top-down), matching biological gain control.',
        'InteractionRules model PFC reappraisal (Ochsner & Gross 2005) without introducing a homunculus \u2014 rules are mechanical, dimension-to-dimension.',
        'DraftStrategy is swappable: dual-route, multi-pathway, or custom strategies produce different transduction profiles with no structural change.',
      ],
      liabilities: [
        'Five dimensions are empirically motivated by projection pathways but not architecturally necessary \u2014 a four- or six-dimension transducer would be structurally identical. What IS load-bearing is the existence of multiple independent dimensions and the dimension-to-modulator routing.',
        'The transducer applies knowledge (dimension mappings) but does not create it \u2014 mappings are static configuration, not learned. Learning requires composition with Predictive Loop or Adaptive Repertoire.',
        'Most participants (ModulatorDrive, Broadcast, Demon) are borrowed from existing patterns \u2014 the transducer\u2019s novel contribution is constraint enforcement and coordinated fan-out, not new computational primitives.',
        'Projection onto fixed dimensions destroys information \u2014 this is a feature (dimensionality reduction for tractability) but applications must ensure relevant information survives the projection.',
        'The Singleton Interpretation anti-pattern: emitting exactly one draft collapses the Multiple Drafts architecture. DraftStrategy implementations must be validated.',
        'DIMENSION INDEPENDENCE NOTE: interaction rules can create implicit dependencies between dimensions. Over-coupled rules risk recreating a global evaluator (The Appraiser anti-pattern). Rules should be sparse and neuroanatomically justified.',
      ],
    },
    knownUses: [
      {
        model:
          'Component Process Model (Scherer 2009, Cognition & Emotion)',
        description:
          'Appraisal theory where stimuli are evaluated on multiple dimensions (novelty, pleasantness, goal-relevance, coping potential, norm compatibility) by independent Stimulus Evaluation Checks (SECs). The CPM is the psychological theory; the Afferent Transducer is the architectural pattern.',
      },
      {
        model:
          'Dual-Route Processing (LeDoux 1996; Coltheart et al. 2001)',
        description:
          'Fast subcortical route (thalamus \u2192 amygdala, ~12ms) produces rapid, coarse evaluation; slow cortical route (thalamus \u2192 cortex \u2192 amygdala, ~120ms) produces detailed, contextualized evaluation. Both routes contribute drafts that compete downstream.',
      },
      {
        model:
          'Somatic Marker Hypothesis (Damasio 1994, 1996)',
        description:
          'Body states serve as evaluative signals: the anterior insula integrates interoceptive, affective, and cognitive appraisals into a unified "feeling state" that biases decision-making without requiring conscious deliberation.',
      },
      {
        model:
          'Sensory Feature Extraction in Deep Learning',
        description:
          'Early layers of CNNs extract independent features (edges, textures, colors) from raw pixels. Each feature map is an independent transduction check; their combination produces a multi-dimensional representation that downstream layers interpret.',
      },
    ],
    relatedPatterns: [
      'Predictive Loop',
      'Pandemonium Engine',
      'Global Workspace Broadcast',
      'Memory Consolidation Loop',
      'Heterophenomenological Observer',
      'Adaptive Repertoire',
      'Neuromodulatory Dial',
      'Narrative Self Aggregator',
      'Repertoire of Counterfactuals',
      'Intentional Stance Adapter',
    ],
  };
