import {
  createDialController,
  createDefaultDialConfig,
  daNEReciprocal,
  ne5HTAntagonism,
  da5HTOpponency,
  dopamineToPandemoniumTemperature,
  norepinephrineToPrecisionGain,
  acetylcholineToLearningRate,
  serotoninToTemporalWindow,
  CHANNELS,
  type CrossChannelRule,
  type DialConfig,
  type GainFunction,
} from './neuromodulatory-dial.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

/** Create a minimal config with all channels at the given tonic level. */
function minimalConfig(tonic = 0.5): DialConfig {
  const channelState = { tonic };
  const decayConfig = { rate: 0.8, threshold: 0.01 };
  const homeoConfig = { setPoint: tonic, rate: 0 }; // no homeostatic drift

  return {
    initialState: {
      dopamine: { ...channelState },
      norepinephrine: { ...channelState },
      acetylcholine: { ...channelState },
      serotonin: { ...channelState },
    },
    gains: [],
    interactions: [],
    decay: {
      dopamine: { ...decayConfig },
      norepinephrine: { ...decayConfig },
      acetylcholine: { ...decayConfig },
      serotonin: { ...decayConfig },
    },
    homeostasis: {
      dopamine: { ...homeoConfig },
      norepinephrine: { ...homeoConfig },
      acetylcholine: { ...homeoConfig },
      serotonin: { ...homeoConfig },
    },
  };
}

describe('Neuromodulatory Dial', () => {
  // -----------------------------------------------------------------------
  // 1. Initial state
  // -----------------------------------------------------------------------
  it('initial state matches config for all 4 channels', () => {
    const config = createDefaultDialConfig();
    const dial = createDialController(config);

    expect(dial.state.dopamine.tonic).toBe(0.5);
    expect(dial.state.norepinephrine.tonic).toBe(0.4);
    expect(dial.state.acetylcholine.tonic).toBe(0.5);
    expect(dial.state.serotonin.tonic).toBe(0.6);

    for (const ch of CHANNELS) {
      expect(dial.state[ch].phasic).toBe(0);
    }
  });

  // -----------------------------------------------------------------------
  // 2-3. Tonic and phasic drives
  // -----------------------------------------------------------------------
  it('tonic drive adjusts tonic level', () => {
    const dial = createDialController(minimalConfig(0.5));
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.2,
      mode: 'tonic',
      source: 'test',
    });
    dial.tick();

    expect(dial.state.dopamine.tonic).toBeCloseTo(0.7, 1);
  });

  it('phasic drive adjusts phasic level', () => {
    const config = minimalConfig(0.5);
    // Disable decay for this test
    config.decay.dopamine = { rate: 1.0, threshold: 0 };
    const dial = createDialController(config);

    dial.drive({
      channel: 'dopamine',
      magnitude: 0.5,
      mode: 'phasic',
      source: 'test',
    });
    dial.tick();

    expect(dial.state.dopamine.phasic).toBe(0.5);
  });

  // -----------------------------------------------------------------------
  // 4. Effective = clamp(tonic + phasic, 0, 1)
  // -----------------------------------------------------------------------
  it('effective level equals clamped tonic + phasic', () => {
    const config = minimalConfig(0.7);
    config.decay.dopamine = { rate: 1.0, threshold: 0 };
    const dial = createDialController(config);

    dial.drive({
      channel: 'dopamine',
      magnitude: 0.5,
      mode: 'phasic',
      source: 'test',
    });
    dial.tick();

    // tonic=0.7, phasic=0.5, raw sum=1.2, clamped to 1.0
    expect(dial.state.dopamine.effective).toBe(1);
  });

  // -----------------------------------------------------------------------
  // 5. Phasic decay each tick
  // -----------------------------------------------------------------------
  it('phasic level decays each tick', () => {
    const config = minimalConfig(0.5);
    config.decay.dopamine = { rate: 0.5, threshold: 0 };
    const dial = createDialController(config);

    dial.drive({
      channel: 'dopamine',
      magnitude: 0.8,
      mode: 'phasic',
      source: 'test',
    });
    dial.tick();

    const afterFirst = dial.state.dopamine.phasic;
    expect(afterFirst).toBeCloseTo(0.4, 5); // 0.8 * 0.5

    dial.tick();
    expect(dial.state.dopamine.phasic).toBeCloseTo(0.2, 5); // 0.4 * 0.5
  });

  // -----------------------------------------------------------------------
  // 6. Phasic threshold snap-to-zero
  // -----------------------------------------------------------------------
  it('phasic snaps to zero when below threshold', () => {
    const config = minimalConfig(0.5);
    config.decay.dopamine = { rate: 0.5, threshold: 0.1 };
    const dial = createDialController(config);

    dial.drive({
      channel: 'dopamine',
      magnitude: 0.15,
      mode: 'phasic',
      source: 'test',
    });
    dial.tick();
    // 0.15 * 0.5 = 0.075 < 0.1 → snap to 0
    expect(dial.state.dopamine.phasic).toBe(0);
  });

  // -----------------------------------------------------------------------
  // 7. Homeostatic drift toward set-point
  // -----------------------------------------------------------------------
  it('tonic drifts toward homeostatic set-point', () => {
    const config = minimalConfig(0.8);
    config.homeostasis.dopamine = { setPoint: 0.5, rate: 0.1 };
    const dial = createDialController(config);

    dial.tick();

    // diff = 0.5 - 0.8 = -0.3, drift = -0.3 * 0.1 = -0.03
    // new tonic = 0.8 - 0.03 = 0.77
    expect(dial.state.dopamine.tonic).toBeCloseTo(0.77, 2);
  });

  // -----------------------------------------------------------------------
  // 8. Multiple drives accumulate
  // -----------------------------------------------------------------------
  it('multiple drives accumulate within a single tick', () => {
    const dial = createDialController(minimalConfig(0.3));
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.1,
      mode: 'tonic',
      source: 'a',
    });
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.2,
      mode: 'tonic',
      source: 'b',
    });
    dial.tick();

    // 0.3 + 0.1 + 0.2 = 0.6
    expect(dial.state.dopamine.tonic).toBeCloseTo(0.6, 1);
  });

  // -----------------------------------------------------------------------
  // 9. State clamping [0,1]
  // -----------------------------------------------------------------------
  it('tonic state is clamped to [0, 1]', () => {
    const dial = createDialController(minimalConfig(0.9));
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.5,
      mode: 'tonic',
      source: 'test',
    });
    dial.tick();
    expect(dial.state.dopamine.tonic).toBe(1);

    const dialLow = createDialController(minimalConfig(0.1));
    dialLow.drive({
      channel: 'dopamine',
      magnitude: -0.5,
      mode: 'tonic',
      source: 'test',
    });
    dialLow.tick();
    expect(dialLow.state.dopamine.tonic).toBe(0);
  });

  // -----------------------------------------------------------------------
  // 10-12. Cross-channel interactions
  // -----------------------------------------------------------------------
  it('DA-NE reciprocal: high DA suppresses NE', () => {
    const config = minimalConfig(0.5);
    config.decay.norepinephrine = { rate: 1.0, threshold: 0 };
    config.interactions = [daNEReciprocal()];
    const dial = createDialController(config);

    // Drive DA high
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.4,
      mode: 'tonic',
      source: 'test',
    });
    dial.tick();

    // High DA (0.9) should produce negative phasic drive on NE
    expect(dial.state.norepinephrine.phasic).toBeLessThan(0);
  });

  it('NE-5HT antagonism: high NE suppresses 5HT', () => {
    const config = minimalConfig(0.5);
    config.decay.serotonin = { rate: 1.0, threshold: 0 };
    config.interactions = [ne5HTAntagonism()];
    const dial = createDialController(config);

    dial.drive({
      channel: 'norepinephrine',
      magnitude: 0.4,
      mode: 'tonic',
      source: 'test',
    });
    dial.tick();

    // High NE (0.9) should suppress 5HT
    expect(dial.state.serotonin.phasic).toBeLessThan(0);
  });

  it('DA-5HT opponency: high DA suppresses 5HT', () => {
    const config = minimalConfig(0.5);
    config.decay.serotonin = { rate: 1.0, threshold: 0 };
    config.interactions = [da5HTOpponency()];
    const dial = createDialController(config);

    dial.drive({
      channel: 'dopamine',
      magnitude: 0.4,
      mode: 'tonic',
      source: 'test',
    });
    dial.tick();

    expect(dial.state.serotonin.phasic).toBeLessThan(0);
  });

  it('interaction and pending drives clamp tonic to [0, 1] and phasic to [-1, 1]', () => {
    const config = minimalConfig(0.5);
    for (const ch of CHANNELS) {
      config.decay[ch] = { rate: 1.0, threshold: 0 };
    }
    const rule = (
      target: CrossChannelRule['target'],
      magnitude: number,
      mode: 'tonic' | 'phasic'
    ): CrossChannelRule => ({
      source: 'dopamine',
      target,
      interact: () => ({ channel: target, magnitude, mode, source: 'test' }),
    });
    config.interactions = [
      rule('norepinephrine', 2, 'tonic'),
      rule('acetylcholine', -2, 'phasic'),
    ];
    const dial = createDialController(config);

    dial.drive({ channel: 'serotonin', magnitude: -2, mode: 'tonic', source: 'test' });
    dial.drive({ channel: 'dopamine', magnitude: 2, mode: 'phasic', source: 'test' });
    dial.tick();

    expect(dial.state.norepinephrine.tonic).toBe(1);
    expect(dial.state.acetylcholine.phasic).toBe(-1);
    expect(dial.state.serotonin.tonic).toBe(0);
    expect(dial.state.dopamine.phasic).toBe(1);
  });

  it('controller applies an interaction drive to the channel the drive names', () => {
    const config = minimalConfig(0.5);
    config.decay.acetylcholine = { rate: 1.0, threshold: 0 };
    config.interactions = [
      {
        source: 'dopamine',
        target: 'serotonin',
        interact: (sourceEffective) => ({
          channel: 'acetylcholine',
          magnitude: sourceEffective * 0.2,
          mode: 'phasic',
          source: 'test',
        }),
      },
    ];
    const dial = createDialController(config);

    dial.tick();

    expect(dial.state.acetylcholine.phasic).toBeCloseTo(0.1, 10);
    expect(dial.state.serotonin.phasic).toBe(0);
  });

  it('interaction rules are one-directional: the target does not drive the source', () => {
    const config = minimalConfig(0.5);
    config.interactions = [
      daNEReciprocal(),
      ne5HTAntagonism(),
      da5HTOpponency(),
    ];
    const dial = createDialController(config);

    // Push the targets high and leave DA at its neutral 0.5
    dial.drive({ channel: 'norepinephrine', magnitude: 0.4, mode: 'tonic', source: 'test' });
    dial.drive({ channel: 'serotonin', magnitude: 0.4, mode: 'tonic', source: 'test' });
    dial.tick();

    expect(dial.state.dopamine.phasic).toBe(0);
    expect(dial.state.dopamine.tonic).toBe(0.5);
    // NE 0.9 is above the 5-HT rule's 0.4 neutral point: -(0.9 - 0.4) * 0.1 * decay 0.8
    expect(dial.state.serotonin.phasic).toBeCloseTo(-0.04, 10);
    // 5-HT does not drive NE
    expect(dial.state.norepinephrine.phasic).toBe(0);
  });

  // -----------------------------------------------------------------------
  // 13. Cascade stability
  // -----------------------------------------------------------------------
  it('cross-channel interactions do not produce runaway cascade', () => {
    const config = minimalConfig(0.5);
    config.interactions = [
      daNEReciprocal(),
      ne5HTAntagonism(),
      da5HTOpponency(),
    ];
    config.homeostasis = {
      dopamine: { setPoint: 0.5, rate: 0.05 },
      norepinephrine: { setPoint: 0.5, rate: 0.05 },
      acetylcholine: { setPoint: 0.5, rate: 0.05 },
      serotonin: { setPoint: 0.5, rate: 0.05 },
    };
    const dial = createDialController(config);

    // Strong perturbation
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.5,
      mode: 'phasic',
      source: 'test',
    });

    // Run many ticks — should remain bounded
    for (let i = 0; i < 100; i++) {
      dial.tick();
    }

    for (const ch of CHANNELS) {
      expect(dial.state[ch].effective).toBeGreaterThanOrEqual(0);
      expect(dial.state[ch].effective).toBeLessThanOrEqual(1);
    }
  });

  // -----------------------------------------------------------------------
  // 14-17. Gain function factories
  // -----------------------------------------------------------------------
  it('DA -> Pandemonium temperature gain', () => {
    let temp = 1.0;
    const config = minimalConfig(0.8);
    config.gains = [
      dopamineToPandemoniumTemperature((t) => (temp = t), 0.1, 2.0),
    ];
    const dial = createDialController(config);

    dial.tick();

    // DA effective = 0.8, temp = max - eff * (max - min) = 2.0 - 0.8 * 1.9 = 0.48
    expect(temp).toBeCloseTo(0.48, 1);
    expect(temp).toBeGreaterThan(0.1);
    expect(temp).toBeLessThan(2.0);
  });

  it('NE -> Predictive Loop precision gain', () => {
    let precision = 0;
    const config = minimalConfig(0.7);
    config.gains = [
      norepinephrineToPrecisionGain((g) => (precision = g), 0.1, 1.0),
    ];
    const dial = createDialController(config);

    dial.tick();

    // NE effective = 0.7, gain = 0.1 + 0.7 * 0.9 = 0.73
    expect(precision).toBeCloseTo(0.73, 1);
  });

  it('ACh -> learning rate gain', () => {
    let lr = 0;
    const config = minimalConfig(0.6);
    config.gains = [
      acetylcholineToLearningRate((v) => (lr = v), 0.01, 0.5),
    ];
    const dial = createDialController(config);

    dial.tick();

    // ACh effective = 0.6, lr = 0.01 + 0.6 * 0.49 = 0.304
    expect(lr).toBeCloseTo(0.304, 2);
  });

  it('5-HT -> temporal window gain', () => {
    let window = 0;
    const config = minimalConfig(0.8);
    config.gains = [
      serotoninToTemporalWindow((w) => (window = w), 10, 100),
    ];
    const dial = createDialController(config);

    dial.tick();

    // 5HT effective = 0.8, window = 10 + 0.8 * 90 = 82
    expect(window).toBeCloseTo(82, 0);
  });

  it.each<{
    name: string;
    bridge: (set: (x: number) => void, min: number, max: number) => GainFunction;
    channel: GainFunction['channel'];
    atZero: number;
    atQuarter: number;
    atOne: number;
  }>([
    {
      name: 'dopamineToPandemoniumTemperature',
      bridge: dopamineToPandemoniumTemperature,
      channel: 'dopamine',
      atZero: 6,
      atQuarter: 5,
      atOne: 2,
    },
    {
      name: 'norepinephrineToPrecisionGain',
      bridge: norepinephrineToPrecisionGain,
      channel: 'norepinephrine',
      atZero: 2,
      atQuarter: 3,
      atOne: 6,
    },
    {
      name: 'acetylcholineToLearningRate',
      bridge: acetylcholineToLearningRate,
      channel: 'acetylcholine',
      atZero: 2,
      atQuarter: 3,
      atOne: 6,
    },
    {
      name: 'serotoninToTemporalWindow',
      bridge: serotoninToTemporalWindow,
      channel: 'serotonin',
      atZero: 2,
      atQuarter: 3,
      atOne: 6,
    },
  ])(
    '$name maps effective level linearly onto [min, max]',
    ({ bridge, channel, atZero, atQuarter, atOne }) => {
      const written: number[] = [];
      const gain = bridge((x) => written.push(x), 2, 6);

      gain.apply(0);
      gain.apply(0.25);
      gain.apply(1);
      // Out-of-range levels clamp to the range ends
      gain.apply(-1);
      gain.apply(2);

      expect(gain.channel).toBe(channel);
      expect(written).toEqual([atZero, atQuarter, atOne, atZero, atOne]);
    }
  );

  // -----------------------------------------------------------------------
  // 18. Gains fire on each tick
  // -----------------------------------------------------------------------
  it('gains fire on every tick', () => {
    let callCount = 0;
    const config = minimalConfig(0.5);
    config.gains = [
      {
        channel: 'dopamine',
        targetParam: 'test',
        apply() {
          callCount++;
        },
      },
    ];
    const dial = createDialController(config);

    dial.tick();
    dial.tick();
    dial.tick();

    expect(callCount).toBe(3);
  });

  // -----------------------------------------------------------------------
  // 19. Runtime gain registration
  // -----------------------------------------------------------------------
  it('registerGain adds gains that fire on subsequent ticks', () => {
    const dial = createDialController(minimalConfig(0.5));
    let fired = false;

    dial.registerGain({
      channel: 'dopamine',
      targetParam: 'test',
      apply() {
        fired = true;
      },
    });

    dial.tick();
    expect(fired).toBe(true);
  });

  // -----------------------------------------------------------------------
  // 20. Observer divergence -> NE drive composition
  // -----------------------------------------------------------------------
  it('Observer divergence signals can drive NE (composition bridge)', () => {
    const config = minimalConfig(0.4);
    config.decay.norepinephrine = { rate: 1.0, threshold: 0 };
    const dial = createDialController(config);

    // Simulate Observer divergence → NE phasic drive
    const divergenceMagnitude = 0.6;
    dial.drive({
      channel: 'norepinephrine',
      magnitude: divergenceMagnitude,
      mode: 'phasic',
      source: 'observer-divergence',
    });
    dial.tick();

    // NE should have increased
    expect(dial.state.norepinephrine.effective).toBeGreaterThan(0.4);
  });

  // -----------------------------------------------------------------------
  // 21. DA burst -> Pandemonium sharpening composition
  // -----------------------------------------------------------------------
  it('DA burst sharpens Pandemonium temperature (composition)', () => {
    let temp = 1.0;
    const config = minimalConfig(0.5);
    config.decay.dopamine = { rate: 1.0, threshold: 0 };
    config.gains = [
      dopamineToPandemoniumTemperature((t) => (temp = t), 0.1, 2.0),
    ];
    const dial = createDialController(config);

    // Baseline tick
    dial.tick();
    const baselineTemp = temp;

    // DA phasic burst
    dial.drive({
      channel: 'dopamine',
      magnitude: 0.4,
      mode: 'phasic',
      source: 'reward-signal',
    });
    dial.tick();

    // Temperature should decrease (sharpen) with higher DA
    expect(temp).toBeLessThan(baselineTemp);
  });

  // -----------------------------------------------------------------------
  // 22. Full Observer -> Dial -> behavior cycle
  // -----------------------------------------------------------------------
  it('full Observer -> Dial -> downstream modulation cycle', () => {
    let precision = 0;
    const config = minimalConfig(0.4);
    config.decay.norepinephrine = { rate: 0.9, threshold: 0.01 };
    config.gains = [
      norepinephrineToPrecisionGain((g) => (precision = g), 0.1, 1.0),
    ];
    const dial = createDialController(config);

    // Baseline
    dial.tick();
    const baselinePrecision = precision;

    // Observer detects divergence → drives NE
    dial.drive({
      channel: 'norepinephrine',
      magnitude: 0.3,
      mode: 'phasic',
      source: 'observer-divergence',
    });
    dial.tick();

    // NE boost → precision increase
    expect(precision).toBeGreaterThan(baselinePrecision);

    // Over time, phasic decays and precision returns toward baseline
    for (let i = 0; i < 20; i++) {
      dial.tick();
    }
    expect(precision).toBeCloseTo(baselinePrecision, 1);
  });

  // -----------------------------------------------------------------------
  // 23. Default config produces stable resting state
  // -----------------------------------------------------------------------
  it('default config produces stable resting state', () => {
    const dial = createDialController(createDefaultDialConfig());

    // Run many ticks with no external drives
    for (let i = 0; i < 50; i++) {
      dial.tick();
    }

    // All channels should be near their set-points
    expect(dial.state.dopamine.tonic).toBeCloseTo(0.5, 1);
    expect(dial.state.norepinephrine.tonic).toBeCloseTo(0.4, 1);
    expect(dial.state.acetylcholine.tonic).toBeCloseTo(0.5, 1);
    expect(dial.state.serotonin.tonic).toBeCloseTo(0.6, 1);

    // All phasic levels should be zero
    for (const ch of CHANNELS) {
      expect(dial.state[ch].phasic).toBe(0);
    }
  });
});
