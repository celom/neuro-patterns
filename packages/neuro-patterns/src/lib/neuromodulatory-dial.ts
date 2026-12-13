/**
 * The four modulatory channels. {@link CHANNELS} and the per-channel
 * records of {@link DialConfig} name exactly these.
 */
export type ModulatorChannel =
  | 'dopamine'
  | 'norepinephrine'
  | 'acetylcholine'
  | 'serotonin';

/** Every {@link ModulatorChannel}. */
export const CHANNELS: readonly ModulatorChannel[] = [
  'dopamine',
  'norepinephrine',
  'acetylcholine',
  'serotonin',
] as const;

/**
 * One channel's level. `tonic` in [0, 1] is the baseline; `phasic` in
 * [-1, 1] decays each tick. `effective` is `tonic + phasic` clamped to
 * [0, 1], the value gains and rules read.
 */
export interface ModulatorState {
  tonic: number;
  phasic: number;
  readonly effective: number;
}

/** Request to add `magnitude` to a channel's `tonic` or `phasic` level. */
export interface ModulatorDrive {
  channel: ModulatorChannel;
  magnitude: number;
  mode: 'tonic' | 'phasic';
  /** Sender label. The controller ignores it. */
  source: string;
}

/** Each tick, `apply` receives `channel`'s effective level and writes one parameter. */
export interface GainFunction {
  channel: ModulatorChannel;
  /** Label of the parameter `apply` writes. The controller ignores it. */
  targetParam: string;
  apply(effectiveLevel: number): void;
}

/**
 * One-directional coupling. Each tick, `interact` receives `source`'s
 * effective level and returns a drive. A reciprocal coupling takes two rules.
 */
export interface CrossChannelRule {
  source: ModulatorChannel;
  /** Label. The controller applies the returned drive to the drive's `channel`. */
  target: ModulatorChannel;
  interact(sourceEffective: number): ModulatorDrive;
}

/** Phasic decay of one channel. */
export interface DecayConfig {
  /** Multiplier applied to `phasic` each tick, in (0, 1). */
  rate: number;
  /** `phasic` below this magnitude snaps to 0. */
  threshold: number;
}

/** Tonic drift of one channel: each tick `tonic` moves by `rate × (setPoint − tonic)`. */
export interface HomeostasisConfig {
  setPoint: number;
  rate: number;
}

/** {@link createDialController} configuration. */
export interface DialConfig {
  initialState: Record<ModulatorChannel, { tonic: number }>;
  gains: GainFunction[];
  interactions: CrossChannelRule[];
  decay: Record<ModulatorChannel, DecayConfig>;
  homeostasis: Record<ModulatorChannel, HomeostasisConfig>;
}

/** Gain loop over the four channels. Meaning comes only from the injected gain functions. */
export interface DialController {
  /** Live levels, mutated in place by `tick`. */
  readonly state: Readonly<Record<ModulatorChannel, ModulatorState>>;
  /** Queue a drive for the next `tick`. */
  drive(signal: ModulatorDrive): void;
  /**
   * Advance one step, in order: apply queued drives; apply every rule's
   * drive, all rules reading levels before any applies; drift tonic toward
   * set-points; decay phasic; call every gain.
   */
  tick(): void;
  /** Add a gain, called from the next `tick` after the existing ones. */
  registerGain(gain: GainFunction): void;
}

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

/** Create a {@link DialController}. Phasic levels start at 0. */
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
      for (const d of pendingDrives) {
        applyDrive(d);
      }
      pendingDrives.length = 0;

      // Read every source before applying any drive: no cascade within a tick.
      const interactionDrives = config.interactions.map((rule) =>
        rule.interact(state[rule.source].effective)
      );
      for (const d of interactionDrives) {
        applyDrive(d);
      }

      for (const ch of CHANNELS) {
        const h = config.homeostasis[ch];
        const diff = h.setPoint - state[ch].tonic;
        state[ch].tonic = clamp(state[ch].tonic + diff * h.rate, 0, 1);
      }

      for (const ch of CHANNELS) {
        const d = config.decay[ch];
        state[ch].phasic *= d.rate;
        if (Math.abs(state[ch].phasic) < d.threshold) {
          state[ch].phasic = 0;
        }
      }

      for (const g of gains) {
        g.apply(state[g.channel].effective);
      }
    },

    registerGain(gain: GainFunction): void {
      gains.push(gain);
    },
  };
}

/**
 * Illustrative, unsourced defaults: each channel starts at its set-point;
 * no gains or rules. Returns a new config per call.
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

/**
 * DA → NE rule: phasic NE drive of `-(DA − 0.5) × 0.1`. DA above 0.5
 * suppresses NE; below, raises it. Despite the name, NE does not drive DA.
 */
export function daNEReciprocal(): CrossChannelRule {
  return {
    source: 'dopamine',
    target: 'norepinephrine',
    interact(sourceEffective: number): ModulatorDrive {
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
 * NE → 5-HT rule: phasic 5-HT drive of `-(NE − 0.4) × 0.1`, neutral at
 * NE's default set-point. 5-HT does not drive NE.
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

/** DA → 5-HT rule: phasic 5-HT drive of `-(DA − 0.5) × 0.08`. 5-HT does not drive DA. */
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

/** Gain writing `atZero` at level 0 and `atOne` at 1, linear and clamped between them. */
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
 * DA gain for the Pandemonium softmax temperature, inverted: level 0 writes
 * `max`, 1 writes `min`, linear and clamped. High DA sharpens competition.
 */
export function dopamineToPandemoniumTemperature(
  setTemp: (t: number) => void,
  min: number,
  max: number
): GainFunction {
  return linearGain('dopamine', 'pandemonium.temperature', setTemp, max, min);
}

/** NE gain for predictive-loop precision: level 0 writes `min`, 1 writes `max`, linear and clamped. */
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

/** ACh gain for the repertoire learning rate: level 0 writes `min`, 1 writes `max`, linear and clamped. */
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
 * 5-HT gain for the memory-consolidation temporal window: level 0 writes
 * `min`, 1 writes `max`, linear and clamped.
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
