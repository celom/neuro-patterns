import type { NeuralPattern } from './neural-pattern.js';

// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * The four ascending modulatory channels.
 *
 * ARCHITECTURAL NOTE: the existence of multiple interacting channels
 * is load-bearing (a single channel cannot model cross-channel
 * dynamics like DA-NE reciprocal inhibition). The specific number
 * four and the specific identities (DA/NE/ACh/5-HT) are empirically
 * motivated by well-characterized ascending modulatory systems, but
 * are not architecturally necessary — a three- or five-channel Dial
 * would be structurally identical. The DialController iterates over
 * the CHANNELS array and is agnostic to its length.
 */
export type ModulatorChannel =
  | 'dopamine'
  | 'norepinephrine'
  | 'acetylcholine'
  | 'serotonin';

/** All four channels as an array for iteration. */
export const CHANNELS: readonly ModulatorChannel[] = [
  'dopamine',
  'norepinephrine',
  'acetylcholine',
  'serotonin',
] as const;

/**
 * Tonic/phasic duality of a single modulatory channel.
 *
 * Tonic: slow baseline level (seconds–minutes timescale).
 * Phasic: fast transient burst (milliseconds), decays toward zero.
 * Effective: clamped sum used by gain functions.
 *
 * Maps to the dual firing modes of modulatory neurons:
 * tonic background firing vs phasic burst responses.
 */
export interface ModulatorState {
  tonic: number;
  phasic: number;
  readonly effective: number;
}

/**
 * An afferent drive requesting a channel change.
 * NOT a command — drives are accumulated and mechanically resolved each tick.
 */
export interface ModulatorDrive {
  channel: ModulatorChannel;
  magnitude: number;
  mode: 'tonic' | 'phasic';
  source: string;
}

/**
 * Maps one channel to one target parameter — the minimal composition unit.
 * The gain function is a pure transformation: effective level → parameter adjustment.
 * It carries NO interpretive power over the parameter's meaning.
 */
export interface GainFunction {
  channel: ModulatorChannel;
  targetParam: string;
  apply(effectiveLevel: number): void;
}

/**
 * Cross-channel interaction rule. Models reciprocal connections between
 * modulatory nuclei (e.g., VTA↔LC, LC↔DRN).
 */
export interface CrossChannelRule {
  source: ModulatorChannel;
  target: ModulatorChannel;
  interact(sourceEffective: number): ModulatorDrive;
}

/** Phasic decay configuration per channel. */
export interface DecayConfig {
  /** Multiplicative decay per tick, (0,1). */
  rate: number;
  /** Snap-to-zero threshold. */
  threshold: number;
}

/** Homeostatic set-point configuration per channel. */
export interface HomeostasisConfig {
  /** Target tonic level. */
  setPoint: number;
  /** Drift rate toward set-point per tick. */
  rate: number;
}

/** Full configuration for the Dial controller. */
export interface DialConfig {
  initialState: Record<ModulatorChannel, { tonic: number }>;
  gains: GainFunction[];
  interactions: CrossChannelRule[];
  decay: Record<ModulatorChannel, DecayConfig>;
  homeostasis: Record<ModulatorChannel, HomeostasisConfig>;
}

/**
 * The controller — a mechanical gain loop, NOT a homunculus.
 *
 * Each tick resolves: drives → cross-channel interactions →
 * homeostatic drift → phasic decay → apply gain functions.
 *
 * The controller has no interpretive power. It adjusts numbers
 * based on other numbers. The meaning of those numbers is determined
 * by the gain functions, which are injected from outside.
 */
export interface DialController {
  readonly state: Readonly<Record<ModulatorChannel, ModulatorState>>;
  drive(signal: ModulatorDrive): void;
  tick(): void;
  registerGain(gain: GainFunction): void;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function createModulatorState(tonic: number): ModulatorState {
  return {
    tonic,
    phasic: 0,
    get effective() {
      return clamp(this.tonic + this.phasic, 0, 1);
    },
  };
}

// ---------------------------------------------------------------------------
// Factory: DialController
// ---------------------------------------------------------------------------

/**
 * Create a {@link DialController} from configuration.
 *
 * The tick() cycle:
 * 1. Apply pending drives to tonic/phasic levels
 * 2. Resolve cross-channel interactions (one pass, no iteration)
 * 3. Homeostatic drift toward set-points
 * 4. Phasic decay
 * 5. Apply all registered gain functions
 */
export function createDialController(config: DialConfig): DialController {
  const state: Record<ModulatorChannel, ModulatorState> = {} as Record<
    ModulatorChannel,
    ModulatorState
  >;
  for (const ch of CHANNELS) {
    state[ch] = createModulatorState(config.initialState[ch].tonic);
  }

  const pendingDrives: ModulatorDrive[] = [];
  const gains: GainFunction[] = [...config.gains];

  return {
    get state() {
      return state;
    },

    drive(signal: ModulatorDrive): void {
      pendingDrives.push(signal);
    },

    tick(): void {
      // 1. Apply pending drives
      for (const d of pendingDrives) {
        if (d.mode === 'tonic') {
          state[d.channel].tonic = clamp(
            state[d.channel].tonic + d.magnitude,
            0,
            1
          );
        } else {
          state[d.channel].phasic = clamp(
            state[d.channel].phasic + d.magnitude,
            -1,
            1
          );
        }
      }
      pendingDrives.length = 0;

      // 2. Cross-channel interactions (single pass — no cascade)
      const interactionDrives: ModulatorDrive[] = [];
      for (const rule of config.interactions) {
        const sourceEff = state[rule.source].effective;
        interactionDrives.push(rule.interact(sourceEff));
      }
      for (const d of interactionDrives) {
        if (d.mode === 'tonic') {
          state[d.channel].tonic = clamp(
            state[d.channel].tonic + d.magnitude,
            0,
            1
          );
        } else {
          state[d.channel].phasic = clamp(
            state[d.channel].phasic + d.magnitude,
            -1,
            1
          );
        }
      }

      // 3. Homeostatic drift toward set-points
      for (const ch of CHANNELS) {
        const h = config.homeostasis[ch];
        const diff = h.setPoint - state[ch].tonic;
        state[ch].tonic = clamp(state[ch].tonic + diff * h.rate, 0, 1);
      }

      // 4. Phasic decay
      for (const ch of CHANNELS) {
        const d = config.decay[ch];
        state[ch].phasic *= d.rate;
        if (Math.abs(state[ch].phasic) < d.threshold) {
          state[ch].phasic = 0;
        }
      }

      // 5. Apply gain functions
      for (const g of gains) {
        g.apply(state[g.channel].effective);
      }
    },

    registerGain(gain: GainFunction): void {
      gains.push(gain);
    },
  };
}

// ---------------------------------------------------------------------------
// Default configuration
// ---------------------------------------------------------------------------

/**
 * Neurobiologically plausible defaults for the four channels.
 *
 * Set-points reflect resting-state tonic firing rates (normalized).
 * Decay rates model the different timescales of phasic responses.
 */
export function createDefaultDialConfig(): DialConfig {
  return {
    initialState: {
      dopamine: { tonic: 0.5 },
      norepinephrine: { tonic: 0.4 },
      acetylcholine: { tonic: 0.5 },
      serotonin: { tonic: 0.6 },
    },
    gains: [],
    interactions: [],
    decay: {
      dopamine: { rate: 0.8, threshold: 0.01 },
      norepinephrine: { rate: 0.7, threshold: 0.01 },
      acetylcholine: { rate: 0.85, threshold: 0.01 },
      serotonin: { rate: 0.9, threshold: 0.01 },
    },
    homeostasis: {
      dopamine: { setPoint: 0.5, rate: 0.05 },
      norepinephrine: { setPoint: 0.4, rate: 0.05 },
      acetylcholine: { setPoint: 0.5, rate: 0.05 },
      serotonin: { setPoint: 0.6, rate: 0.05 },
    },
  };
}

// ---------------------------------------------------------------------------
// Cross-channel interaction rules
// ---------------------------------------------------------------------------

/**
 * DA-NE reciprocal interaction.
 *
 * High DA suppresses NE (phasic inhibition), implementing the
 * exploitation/exploration trade-off at the modulatory level.
 *
 * Brain mapping: VTA → LC projections (Sara 2009).
 */
export function daNEReciprocal(): CrossChannelRule {
  return {
    source: 'dopamine',
    target: 'norepinephrine',
    interact(sourceEffective: number): ModulatorDrive {
      // High DA → suppress NE (negative phasic drive)
      const suppression = -(sourceEffective - 0.5) * 0.1;
      return {
        channel: 'norepinephrine',
        magnitude: suppression,
        mode: 'phasic',
        source: 'da-ne-reciprocal',
      };
    },
  };
}

/**
 * NE-5HT antagonism.
 *
 * High NE suppresses 5-HT (urgency overrides patience).
 *
 * Brain mapping: LC → DRN inhibitory projections (Haddjeri et al. 1997).
 */
export function ne5HTAntagonism(): CrossChannelRule {
  return {
    source: 'norepinephrine',
    target: 'serotonin',
    interact(sourceEffective: number): ModulatorDrive {
      const suppression = -(sourceEffective - 0.4) * 0.1;
      return {
        channel: 'serotonin',
        magnitude: suppression,
        mode: 'phasic',
        source: 'ne-5ht-antagonism',
      };
    },
  };
}

/**
 * DA-5HT opponency.
 *
 * DA and 5-HT antagonize each other: DA promotes impulsive reward-seeking,
 * 5-HT promotes patient waiting. High DA suppresses 5-HT.
 *
 * Brain mapping: VTA → DRN mutual inhibition (Daw et al. 2002).
 */
export function da5HTOpponency(): CrossChannelRule {
  return {
    source: 'dopamine',
    target: 'serotonin',
    interact(sourceEffective: number): ModulatorDrive {
      const suppression = -(sourceEffective - 0.5) * 0.08;
      return {
        channel: 'serotonin',
        magnitude: suppression,
        mode: 'phasic',
        source: 'da-5ht-opponency',
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Gain function factories (composition bridges)
// ---------------------------------------------------------------------------

/**
 * DA → Pandemonium softmax temperature.
 *
 * High DA sharpens competition (exploitation); low DA broadens it (exploration).
 *
 * Brain mapping: DA reward prediction error modulates corticostriatal
 * competition (Schultz, Dayan & Montague 1997).
 */
export function dopamineToPandemoniumTemperature(
  setTemp: (t: number) => void,
  min: number,
  max: number
): GainFunction {
  return {
    channel: 'dopamine',
    targetParam: 'pandemonium.temperature',
    apply(effective: number): void {
      // High DA → low temperature (sharp), low DA → high temperature (broad)
      const temp = max - effective * (max - min);
      setTemp(clamp(temp, min, max));
    },
  };
}

/**
 * NE → Predictive Loop precision weighting.
 *
 * High NE increases precision (tighter error-based updating);
 * low NE loosens precision (more tolerant of prediction errors).
 *
 * Brain mapping: LC-NE modulates sensory gain and precision
 * (Aston-Jones & Cohen 2005).
 */
export function norepinephrineToPrecisionGain(
  setGain: (g: number) => void,
  min: number,
  max: number
): GainFunction {
  return {
    channel: 'norepinephrine',
    targetParam: 'predictiveLoop.precision',
    apply(effective: number): void {
      const gain = min + effective * (max - min);
      setGain(clamp(gain, min, max));
    },
  };
}

/**
 * ACh → Adaptive Repertoire Hebbian learning rate.
 *
 * High ACh increases plasticity (faster weight changes);
 * low ACh reduces it (stable weights, retrieval-dominant).
 *
 * Brain mapping: Basal forebrain cholinergic modulation of
 * cortical plasticity (Hasselmo 2006; Yu & Dayan 2005).
 */
export function acetylcholineToLearningRate(
  setLR: (lr: number) => void,
  min: number,
  max: number
): GainFunction {
  return {
    channel: 'acetylcholine',
    targetParam: 'repertoire.learningRate',
    apply(effective: number): void {
      const lr = min + effective * (max - min);
      setLR(clamp(lr, min, max));
    },
  };
}

/**
 * 5-HT → Memory Consolidation temporal window.
 *
 * High 5-HT broadens the temporal window (patient, long-horizon consolidation);
 * low 5-HT narrows it (impulsive, recent-only consolidation).
 *
 * Brain mapping: Dorsal raphe 5-HT modulates temporal discounting
 * (Miyazaki et al. 2014; Daw et al. 2002).
 */
export function serotoninToTemporalWindow(
  setWindow: (w: number) => void,
  min: number,
  max: number
): GainFunction {
  return {
    channel: 'serotonin',
    targetParam: 'memoryConsolidation.temporalWindow',
    apply(effective: number): void {
      const window = min + effective * (max - min);
      setWindow(clamp(window, min, max));
    },
  };
}

// ---------------------------------------------------------------------------
// Pattern descriptor
// ---------------------------------------------------------------------------

type NeuromodulatoryDialParticipants =
  | 'modulatorState'
  | 'modulatorDrive'
  | 'gainFunction'
  | 'crossChannelRule'
  | 'dialController';

/** Pattern descriptor for the Neuromodulatory Dial architecture. */
export const NEUROMODULATORY_DIAL: NeuralPattern<NeuromodulatoryDialParticipants> =
  {
    name: 'Neuromodulatory Dial',
    intent:
      'Four-channel gain modulation that reconfigures the computational properties of all existing patterns without carrying specific content, implementing a mechanical meta-control layer analogous to the ascending modulatory systems (DA/NE/ACh/5-HT).',
    motivation:
      'Every pattern in the catalog has tunable parameters: Pandemonium has temperature, Predictive Loop has precision weighting, Memory Consolidation has replay strategy, and Adaptive Repertoire has learning rates. In isolation each parameter is set once and left static. But biological systems continuously adjust these parameters based on global state signals \u2014 neuromodulatory systems that project diffusely and modify the gain of downstream circuits without carrying specific information content. The Neuromodulatory Dial pattern captures this cross-cutting modulation: a small set of channels, each with tonic/phasic dynamics, that mechanically adjust the operating point of every other pattern through registered gain functions.',
    participants: {
      modulatorState: {
        name: 'ModulatorState',
        role: 'Tonic/phasic duality of a single channel. Tonic represents the slow baseline (seconds\u2013minutes); phasic represents fast transients (milliseconds) that decay toward zero. The effective level is the clamped sum. Maps to the dual firing modes of modulatory neurons: tonic background firing vs phasic burst responses.',
      },
      modulatorDrive: {
        name: 'ModulatorDrive',
        role: 'An afferent signal requesting a channel change. Drives are accumulated and mechanically resolved each tick \u2014 they are not commands but inputs to a gain loop. Maps to afferent projections to modulatory nuclei from PFC, amygdala, and brainstem.',
      },
      gainFunction: {
        name: 'GainFunction',
        role: 'Maps one channel\u2019s effective level to one target parameter. The minimal composition unit between the Dial and any other pattern. The gain function is a pure transformation with no interpretive power over the parameter\u2019s meaning. Maps to the effect of neuromodulator receptor activation on postsynaptic computation.',
      },
      crossChannelRule: {
        name: 'CrossChannelRule',
        role: 'Models reciprocal connections between modulatory nuclei. Each rule takes one channel\u2019s effective level and produces a drive on another channel. Resolved in a single pass per tick to prevent cascade instability. Maps to inter-nuclear projections: VTA\u2194LC (Sara 2009), LC\u2194DRN (Haddjeri et al. 1997), VTA\u2194DRN (Daw et al. 2002).',
      },
      dialController: {
        name: 'DialController',
        role: 'Orchestrates the tick cycle: drives \u2192 cross-channel interactions \u2192 homeostatic drift \u2192 phasic decay \u2192 apply gains. Strictly a mechanical gain loop \u2014 NOT a homunculus. Has no interpretive power; adjusts numbers based on other numbers. Maps to the collective dynamics of the ascending modulatory systems as a gain control network.',
      },
    },
    collaborations: [
      {
        between: ['dialController', 'modulatorDrive'],
        description:
          'The controller accumulates drives from external sources and applies them to channel states at the start of each tick.',
      },
      {
        between: ['dialController', 'crossChannelRule'],
        description:
          'After applying external drives, the controller resolves cross-channel interactions in a single pass, preventing cascade runaway.',
      },
      {
        between: ['dialController', 'modulatorState'],
        description:
          'The controller manages state transitions: homeostatic drift toward set-points, phasic decay, and clamping to valid ranges.',
      },
      {
        between: ['dialController', 'gainFunction'],
        description:
          'After state resolution, the controller applies all registered gain functions, propagating modulation to downstream patterns.',
      },
    ],
    consequences: {
      benefits: [
        'Cross-cutting modulation \u2014 a single DA phasic burst can simultaneously sharpen Pandemonium competition, increase Predictive Loop precision, and modulate Repertoire learning rates, all without those patterns knowing about each other.',
        'Tonic/phasic separation enables both slow regime changes (e.g., sustained arousal) and fast transient responses (e.g., reward prediction error bursts).',
        'Gain functions are independently registrable \u2014 adding a new composition seam requires no structural change to the controller or existing gains.',
        'Cross-channel rules model the rich interaction dynamics between modulatory systems (opponent processes, reciprocal inhibition) that are well-documented neuroanatomically.',
        'Homeostatic drift prevents permanent displacement from set-points, providing intrinsic stability.',
      ],
      liabilities: [
        'Parameter explosion \u2014 four channels \u00d7 (tonic, phasic, decay, homeostasis) \u00d7 cross-channel rules creates a large configuration space. Mitigated by neurobiologically plausible defaults.',
        'Temporal aliasing \u2014 the tick rate must match the timescale of the fastest channel dynamics. If ticks are too slow relative to phasic transients, important signals are missed.',
        'Cascade instability \u2014 cross-channel interactions could theoretically produce runaway feedback. Mitigated by single-pass resolution (no iteration) and homeostatic drift.',
        'Gain collapse \u2014 if all channels sit at their homeostatic set-points with no drives, the system loses adaptive flexibility. Requires external perturbation (e.g., Observer divergence signals) to maintain engagement.',
        'The controller is a mechanical gain loop, not a decision-maker. It models neuromodulatory dynamics, not the phenomenology of mood or arousal.',
        'CHANNEL COUNT NOTE: the four-channel structure (DA/NE/ACh/5-HT) is empirically motivated by well-characterized ascending modulatory systems but is not architecturally load-bearing. The DialController is agnostic to channel count — a three- or five-channel variant would be structurally identical. What IS load-bearing is the existence of multiple interacting channels (enabling cross-channel dynamics) and the tonic/phasic duality within each.',
      ],
    },
    knownUses: [
      {
        model: 'Dopamine Reward Prediction Error (Schultz, Dayan & Montague 1997)',
        description:
          'VTA/SNc dopamine neurons fire phasic bursts for unexpected reward (positive RPE) and pause for unexpected omission (negative RPE). This phasic signal modulates corticostriatal plasticity and competition — the prototypical gain modulation signal.',
      },
      {
        model:
          'Adaptive Gain Theory of Locus Coeruleus (Aston-Jones & Cohen 2005)',
        description:
          'The LC-NE system operates in tonic (exploration, broad gain) and phasic (exploitation, focused gain) modes, modulating cortical precision weighting and the exploration-exploitation tradeoff.',
      },
      {
        model:
          'Cholinergic Modulation of Cortical Plasticity (Hasselmo 2006; Yu & Dayan 2005)',
        description:
          'Basal forebrain ACh signals expected uncertainty, gating cortical plasticity: high ACh promotes learning from new input, low ACh favors retrieval of stored representations.',
      },
      {
        model:
          'Serotonergic Temporal Discounting (Miyazaki et al. 2014; Daw et al. 2002)',
        description:
          'Dorsal raphe 5-HT promotes patience and long-horizon temporal discounting. 5-HT depletion produces impulsive choice, preferring immediate over delayed rewards.',
      },
    ],
    relatedPatterns: [
      'Predictive Loop',
      'Pandemonium Engine',
      'Global Workspace Broadcast',
      'Memory Consolidation Loop',
      'Heterophenomenological Observer',
      'Adaptive Repertoire',
      'Narrative Self Aggregator',
    ],
  };
