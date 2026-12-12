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
