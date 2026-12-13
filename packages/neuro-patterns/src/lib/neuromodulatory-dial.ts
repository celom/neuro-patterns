// ---------------------------------------------------------------------------
// Core types
// ---------------------------------------------------------------------------

/**
 * The four ascending modulatory channels.
 *
 * The channel set is closed: this union, {@link CHANNELS} and the
 * per-channel records in {@link DialConfig} all name exactly these four.
 * Multiple interacting channels are load-bearing: a single channel
 * cannot model cross-channel dynamics such as DA → NE inhibition.
 * The identities (DA/NE/ACh/5-HT) follow the well-characterized
 * ascending modulatory systems.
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
 * Each tick the controller calls `apply` with the channel's effective level;
 * `apply` writes the parameter.
 */
export interface GainFunction {
  /** Channel whose effective level is passed to `apply`. */
  channel: ModulatorChannel;
  /** Label naming the parameter `apply` writes. The controller ignores it. */
  targetParam: string;
  apply(effectiveLevel: number): void;
}

/**
 * Cross-channel interaction rule: one direction of a projection between
 * modulatory nuclei (e.g., VTA → LC). A reciprocal connection takes two rules.
 */
export interface CrossChannelRule {
  /** Channel whose effective level is passed to `interact`. */
  source: ModulatorChannel;
  /**
   * Label naming the channel the rule drives. The controller ignores it
   * and applies the returned drive to that drive's `channel`.
   */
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

  function applyDrive(d: ModulatorDrive): void {
    const channel = state[d.channel];
    if (d.mode === 'tonic') {
      channel.tonic = clamp(channel.tonic + d.magnitude, 0, 1);
    } else {
      channel.phasic = clamp(channel.phasic + d.magnitude, -1, 1);
    }
  }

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
        applyDrive(d);
      }
      pendingDrives.length = 0;

      // 2. Cross-channel interactions (single pass — no cascade):
      // every rule reads its source before any interaction drive is applied
      const interactionDrives = config.interactions.map((rule) =>
        rule.interact(state[rule.source].effective)
      );
      for (const d of interactionDrives) {
        applyDrive(d);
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
 * Illustrative defaults for the four channels.
 *
 * Each channel starts at its homeostatic set-point.
 * The values are unsourced.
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
 * DA → NE inhibition. One direction: NE does not drive DA.
 *
 * DA above 0.5 drives NE phasic down, DA below 0.5 drives it up,
 * implementing the exploitation/exploration trade-off at the
 * modulatory level.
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
 * NE → 5-HT inhibition. One direction: 5-HT does not drive NE.
 *
 * NE above 0.4 drives 5-HT phasic down (urgency overrides patience).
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
 * DA → 5-HT inhibition. One direction: 5-HT does not drive DA.
 *
 * DA promotes impulsive reward-seeking, 5-HT promotes patient waiting.
 * DA above 0.5 drives 5-HT phasic down.
 *
 * Brain mapping: DA/5-HT opponency (Daw et al. 2002).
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
 * Gain function mapping effective level 0 → `atZero` and 1 → `atOne`,
 * linearly, clamped to the range between them.
 */
function linearGain(
  channel: ModulatorChannel,
  targetParam: string,
  set: (value: number) => void,
  atZero: number,
  atOne: number
): GainFunction {
  const lo = Math.min(atZero, atOne);
  const hi = Math.max(atZero, atOne);
  return {
    channel,
    targetParam,
    apply(effective: number): void {
      set(clamp(atZero + effective * (atOne - atZero), lo, hi));
    },
  };
}

/**
 * DA → Pandemonium softmax temperature.
 *
 * Effective DA 0 sets `max`, 1 sets `min`: high DA sharpens competition
 * (exploitation); low DA broadens it (exploration).
 *
 * Brain mapping: DA reward prediction error modulates corticostriatal
 * competition (Schultz, Dayan & Montague 1997).
 */
export function dopamineToPandemoniumTemperature(
  setTemp: (t: number) => void,
  min: number,
  max: number
): GainFunction {
  return linearGain('dopamine', 'pandemonium.temperature', setTemp, max, min);
}

/**
 * NE → Predictive Loop precision weighting.
 *
 * Effective NE 0 sets `min`, 1 sets `max`: high NE increases precision
 * (tighter error-based updating); low NE loosens it.
 *
 * Brain mapping: LC-NE modulates sensory gain and precision
 * (Aston-Jones & Cohen 2005).
 */
export function norepinephrineToPrecisionGain(
  setGain: (g: number) => void,
  min: number,
  max: number
): GainFunction {
  return linearGain(
    'norepinephrine',
    'predictiveLoop.precision',
    setGain,
    min,
    max
  );
}

/**
 * ACh → Adaptive Repertoire Hebbian learning rate.
 *
 * Effective ACh 0 sets `min`, 1 sets `max`: high ACh increases plasticity
 * (faster weight changes); low ACh reduces it (stable weights,
 * retrieval-dominant).
 *
 * Brain mapping: Basal forebrain cholinergic modulation of
 * cortical plasticity (Hasselmo 2006; Yu & Dayan 2005).
 */
export function acetylcholineToLearningRate(
  setLR: (lr: number) => void,
  min: number,
  max: number
): GainFunction {
  return linearGain(
    'acetylcholine',
    'repertoire.learningRate',
    setLR,
    min,
    max
  );
}

/**
 * 5-HT → Memory Consolidation temporal window.
 *
 * Effective 5-HT 0 sets `min`, 1 sets `max`: high 5-HT broadens the
 * temporal window (patient, long-horizon consolidation); low 5-HT narrows
 * it (impulsive, recent-only consolidation).
 *
 * Brain mapping: Dorsal raphe 5-HT modulates temporal discounting
 * (Miyazaki et al. 2014; Daw et al. 2002).
 */
export function serotoninToTemporalWindow(
  setWindow: (w: number) => void,
  min: number,
  max: number
): GainFunction {
  return linearGain(
    'serotonin',
    'memoryConsolidation.temporalWindow',
    setWindow,
    min,
    max
  );
}
