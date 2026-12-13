import {
  createAfferentTransducer,
  createDefaultSignalRouter,
  dualRouteDraftStrategy,
  goalRelevanceSuppressesArousal,
  conflictBoostsArousal,
  appraisalAsBroadcast,
  appraisalModulatedDemon,
  appraisalToSomaticMarker,
  draftsAsBids,
  draftsAsSelfReport,
  attentionGainForDimension,
  APPRAISAL_DIMENSIONS,
  type AppraisalDimension,
  type SignalDraft,
  type TransductionCheck,
  type DraftStrategy,
  type AfferentTransducerConfig,
} from './afferent-transducer.js';
import {
  createDialController,
  createDefaultDialConfig,
} from './neuromodulatory-dial.js';
import {
  softmax,
  winnerTakeAll,
  type Demon,
  type InhibitionStrategy,
} from './pandemonium.js';

// ---------------------------------------------------------------------------
// Test-local helpers
// ---------------------------------------------------------------------------

/** Create a minimal set of checks that return the input number scaled per dimension. */
function createNumericChecks(
  baseValue: number
): TransductionCheck<number>[] {
  return APPRAISAL_DIMENSIONS.map((dim, i) => ({
    dimension: dim,
    check: (input: number) => Math.min(1, Math.max(0, (input + i * 0.1) * baseValue)),
  }));
}

/** Create a minimal transducer config for testing. */
function minimalConfig(
  baseValue = 0.1
): AfferentTransducerConfig<number> {
  return {
    checks: createNumericChecks(baseValue),
    draftStrategy: dualRouteDraftStrategy(),
    router: createDefaultSignalRouter(),
  };
}

/** Simple custom draft strategy that produces exactly N drafts. */
function nDraftStrategy(n: number): DraftStrategy {
  return {
    draft(dimensions) {
      return Array.from({ length: n }, (_, i) => ({
        profile: {
          dimensions: { ...dimensions },
          salience: dimensions['arousal'] * dimensions['goal-relevance'],
        },
        route: `route-${i}`,
        latency: (i + 1) * 10,
      }));
    },
  };
}

/** Checks returning a fixed value per dimension. */
function fixedChecks(
  values: Record<AppraisalDimension, number>
): TransductionCheck<number>[] {
  return APPRAISAL_DIMENSIONS.map((dimension) => ({
    dimension,
    check: () => values[dimension],
  }));
}

/** Routes the lowest-latency draft: scores bids on latency, keeps one. */
function fastestDraft(): InhibitionStrategy<SignalDraft> {
  return {
    select: (bids) =>
      winnerTakeAll<SignalDraft>().select(
        bids.map((bid) => ({ output: bid.output, strength: 1 / bid.output.latency }))
      ),
  };
}

function driveMagnitude(
  drives: { channel: string; magnitude: number }[],
  channel: string
): number {
  return drives.find((d) => d.channel === channel)!.magnitude;
}

describe('Afferent Transducer', () => {
  // -----------------------------------------------------------------------
  // 1. Creation & defaults
  // -----------------------------------------------------------------------
  it('1. creates transducer with config and populates all dimensions', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    const signals = transducer.transduce(0.8);

    // All 5 dimensions should be represented in demon modifiers
    for (const dim of APPRAISAL_DIMENSIONS) {
      expect(signals.demonModifiers[dim]).toBeDefined();
    }
    // Should produce drives for the 4 mapped dimensions
    expect(signals.drives.length).toBe(4);
    expect(signals.salience).toBeGreaterThanOrEqual(0);
  });

  // -----------------------------------------------------------------------
  // 2-3. Individual checks
  // -----------------------------------------------------------------------
  it('2. checks are isolated — no cross-dimension access', () => {
    // Each check receives only the raw input, not other checks' outputs
    const callLog: string[] = [];
    const checks: TransductionCheck<number>[] = APPRAISAL_DIMENSIONS.map(
      (dim) => ({
        dimension: dim,
        check: (input: number) => {
          callLog.push(dim);
          return input * 0.5;
        },
      })
    );

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: dualRouteDraftStrategy(),
      router: createDefaultSignalRouter(),
    });

    transducer.transduce(0.6);

    // All 5 checks were called independently
    expect(callLog).toHaveLength(5);
    expect(new Set(callLog).size).toBe(5);
  });

  it('3. checks receive only raw input — verified by tracking arguments', () => {
    const receivedArgs: number[] = [];
    const checks: TransductionCheck<number>[] = [
      {
        dimension: 'valence',
        check: (input: number) => {
          receivedArgs.push(input);
          return 0.7;
        },
      },
      {
        dimension: 'arousal',
        check: (input: number) => {
          receivedArgs.push(input);
          return 0.8;
        },
      },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    transducer.transduce(42);
    // Both checks received the same raw input
    expect(receivedArgs).toEqual([42, 42]);
  });

  // -----------------------------------------------------------------------
  // 4-5. Appraisal profile
  // -----------------------------------------------------------------------
  it('4. appraisal profile has all 5 dimensions', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    transducer.transduce(0.8);

    const drafts = transducer.lastDrafts;
    expect(drafts.length).toBeGreaterThanOrEqual(2);

    const profile = drafts[0].profile;
    for (const dim of APPRAISAL_DIMENSIONS) {
      expect(profile.dimensions[dim]).toBeGreaterThanOrEqual(0);
      expect(profile.dimensions[dim]).toBeLessThanOrEqual(1);
    }
  });

  it('5. salience is computed as arousal * goal-relevance', () => {
    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.8 },
      { dimension: 'goal-relevance', check: () => 0.6 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    // nDraftStrategy passes dimensions through unchanged,
    // so salience = arousal * goal-relevance = 0.8 * 0.6 = 0.48
    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    const signals = transducer.transduce(0);
    expect(signals.salience).toBeCloseTo(0.48, 5);
  });

  // -----------------------------------------------------------------------
  // 6-7. Multiple drafts
  // -----------------------------------------------------------------------
  it('6. dual-route produces exactly 2 drafts', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    transducer.transduce(0.5);

    expect(transducer.lastDrafts).toHaveLength(2);
  });

  it('7. subcortical draft arrives before cortical (lower latency)', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    transducer.transduce(0.5);

    const drafts = transducer.lastDrafts;
    const subcortical = drafts.find((d) => d.route === 'subcortical')!;
    const cortical = drafts.find((d) => d.route === 'cortical')!;

    expect(subcortical).toBeDefined();
    expect(cortical).toBeDefined();
    expect(subcortical.latency).toBeLessThan(cortical.latency);
  });

  // -----------------------------------------------------------------------
  // 8-9. Interaction rules
  // -----------------------------------------------------------------------
  it('8. goal-relevance suppresses arousal', () => {
    // Without interaction rule
    const checksNoRule: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.8 },
      { dimension: 'goal-relevance', check: () => 0.9 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const withoutRule = createAfferentTransducer({
      checks: checksNoRule,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    const signalsNoRule = withoutRule.transduce(0);
    const arousalNoRule = signalsNoRule.demonModifiers['arousal'];

    // With interaction rule
    const withRule = createAfferentTransducer({
      checks: checksNoRule,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      interactions: [goalRelevanceSuppressesArousal()],
    });

    const signalsWithRule = withRule.transduce(0);
    const arousalWithRule = signalsWithRule.demonModifiers['arousal'];

    // High goal-relevance (0.9 > 0.5) should suppress arousal
    expect(arousalWithRule).toBeLessThan(arousalNoRule);
  });

  it('9. conflict boosts arousal', () => {
    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.9 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
    ];

    const withoutRule = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    const signalsNoRule = withoutRule.transduce(0);
    const arousalNoRule = signalsNoRule.demonModifiers['arousal'];

    const withRule = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      interactions: [conflictBoostsArousal()],
    });

    const signalsWithRule = withRule.transduce(0);
    const arousalWithRule = signalsWithRule.demonModifiers['arousal'];

    // High conflict (0.9 > 0.5) should boost arousal
    expect(arousalWithRule).toBeGreaterThan(arousalNoRule);
  });

  // -----------------------------------------------------------------------
  // 10-11. Appraisal prediction
  // -----------------------------------------------------------------------
  it('10. appraisal errors detected when expected differs from actual', () => {
    const checks: TransductionCheck<number>[] = [
      { dimension: 'valence', check: () => 0.8 },
      { dimension: 'arousal', check: () => 0.3 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.1 },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      expectation: {
        expect: () => ({
          dimensions: {
            valence: 0.2,
            arousal: 0.3,
            novelty: 0.5,
            'goal-relevance': 0.5,
            conflict: 0.1,
          },
          salience: 0.15,
        }),
      },
    });

    const signals = transducer.transduce(0);
    // Valence expected 0.2, actual 0.8 → error magnitude 0.6
    expect(signals.appraisalErrors.length).toBeGreaterThan(0);
    const valenceError = signals.appraisalErrors.find(
      (e) => e.dimension === 'valence'
    );
    expect(valenceError).toBeDefined();
    expect(valenceError!.magnitude).toBeCloseTo(0.6, 1);
  });

  it('11. appraisal errors feed back into conflict dimension', () => {
    const checks: TransductionCheck<number>[] = [
      { dimension: 'valence', check: () => 0.9 },
      { dimension: 'arousal', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.1 },
    ];

    // Without expectation — conflict stays at check value
    const noExpect = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });
    const signalsNoExpect = noExpect.transduce(0);
    const conflictNoExpect = signalsNoExpect.demonModifiers['conflict'];

    // With expectation that strongly disagrees on valence
    const withExpect = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      expectation: {
        expect: () => ({
          dimensions: {
            valence: 0.1,
            arousal: 0.5,
            novelty: 0.5,
            'goal-relevance': 0.5,
            conflict: 0.1,
          },
          salience: 0.25,
        }),
      },
    });
    const signalsWithExpect = withExpect.transduce(0);
    const conflictWithExpect = signalsWithExpect.demonModifiers['conflict'];

    // Error feeds into conflict → higher conflict value
    expect(conflictWithExpect).toBeGreaterThan(conflictNoExpect);
  });

  it('appraisal-error conflict reaches interaction rules in the same call', () => {
    const transducer = createAfferentTransducer({
      checks: fixedChecks({
        valence: 0.9,
        arousal: 0.5,
        novelty: 0.5,
        'goal-relevance': 0.5,
        conflict: 0.1,
      }),
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      interactions: [conflictBoostsArousal()],
      expectation: {
        expect: () => ({
          dimensions: {
            valence: 0.1,
            arousal: 0.5,
            novelty: 0.5,
            'goal-relevance': 0.5,
            conflict: 0.1,
          },
        }),
      },
    });

    const signals = transducer.transduce(0);

    // Valence error 0.8 raises conflict 0.1 -> 0.9; the rule then boosts
    // arousal by (0.9 - 0.5) * 0.3. Without the error the rule would
    // lower arousal by (0.1 - 0.5) * 0.3.
    expect(signals.appraisalErrors).toEqual([
      { dimension: 'valence', expected: 0.1, actual: 0.9, magnitude: 0.8 },
    ]);
    expect(signals.demonModifiers['conflict']).toBeCloseTo(0.9, 10);
    expect(signals.demonModifiers['arousal']).toBeCloseTo(0.62, 10);
  });

  // -----------------------------------------------------------------------
  // Draft resolution by competition
  // -----------------------------------------------------------------------
  describe('draft resolution', () => {
    // dualRouteDraftStrategy on these values:
    //   subcortical: arousal 1.0 (0.8 * 1.3, clamped), goal-relevance 0.3,  salience 0.3
    //   cortical:    arousal 0.56,                     goal-relevance 0.78, salience 0.4368
    const checks = fixedChecks({
      valence: 0.5,
      arousal: 0.8,
      novelty: 0.5,
      'goal-relevance': 0.6,
      conflict: 0,
    });

    function transduceWith(strategy?: InhibitionStrategy<SignalDraft>) {
      const transducer = createAfferentTransducer({
        checks,
        draftStrategy: dualRouteDraftStrategy(),
        router: createDefaultSignalRouter(strategy),
      });
      const signals = transducer.transduce(0);
      return { signals, drafts: transducer.lastDrafts };
    }

    it('draftsAsBids wraps each draft with its salience as strength', () => {
      const { drafts } = transduceWith();
      const bids = draftsAsBids(drafts);

      expect(bids.map((b) => b.output)).toEqual([...drafts]);
      expect(bids.map((b) => b.output.route)).toEqual(['subcortical', 'cortical']);
      expect(bids[0].strength).toBeCloseTo(0.3, 10);
      expect(bids[1].strength).toBeCloseTo(0.4368, 10);
    });

    it('winnerTakeAll routes the cortical draft; drives differ from the fastest draft', () => {
      const cortical = transduceWith(winnerTakeAll());
      const fastest = transduceWith(fastestDraft());

      expect(cortical.signals.profile).toEqual(cortical.drafts[1].profile);
      expect(fastest.signals.profile).toEqual(fastest.drafts[0].profile);

      // NE drive = (arousal - 0.5) * 0.4, 5-HT drive = (goal-relevance - 0.5) * 0.4
      expect(driveMagnitude(cortical.signals.drives, 'norepinephrine')).toBeCloseTo(0.024, 10);
      expect(driveMagnitude(fastest.signals.drives, 'norepinephrine')).toBeCloseTo(0.2, 10);
      expect(driveMagnitude(cortical.signals.drives, 'serotonin')).toBeCloseTo(0.112, 10);
      expect(driveMagnitude(fastest.signals.drives, 'serotonin')).toBeCloseTo(-0.08, 10);

      expect(cortical.signals.salience).toBeCloseTo(0.4368, 10);
      expect(fastest.signals.salience).toBeCloseTo(0.3, 10);
    });

    it('without a strategy both drafts shape the signals, weighted by salience', () => {
      const { signals } = transduceWith();

      const total = 0.3 + 0.4368;
      const arousal = (0.3 * 1.0 + 0.4368 * 0.56) / total;
      const goalRelevance = (0.3 * 0.3 + 0.4368 * 0.78) / total;

      expect(signals.demonModifiers['arousal']).toBeCloseTo(arousal, 10);
      expect(signals.demonModifiers['goal-relevance']).toBeCloseTo(goalRelevance, 10);
      expect(driveMagnitude(signals.drives, 'norepinephrine')).toBeCloseTo(
        (arousal - 0.5) * 0.4,
        10
      );
      expect(driveMagnitude(signals.drives, 'serotonin')).toBeCloseTo(
        (goalRelevance - 0.5) * 0.4,
        10
      );
      expect(signals.salience).toBeCloseTo(
        (0.3 * 0.3 + 0.4368 * 0.4368) / total,
        10
      );
    });

    it('softmax blends the drafts; a lower temperature weights the cortical draft more', () => {
      const blendedArousal = (temperature: number) => {
        const subcorticalWeight =
          1 / (1 + Math.exp((0.4368 - 0.3) / temperature));
        return subcorticalWeight * 1.0 + (1 - subcorticalWeight) * 0.56;
      };

      const strategy = softmax<SignalDraft>(1);
      const warm = transduceWith(strategy).signals;
      strategy.setTemperature(0.05);
      const cool = transduceWith(strategy).signals;

      expect(warm.demonModifiers['arousal']).toBeCloseTo(blendedArousal(1), 10);
      expect(cool.demonModifiers['arousal']).toBeCloseTo(blendedArousal(0.05), 10);
      // blendedArousal(1) ≈ 0.765, blendedArousal(0.05) ≈ 0.587: cooling
      // moves arousal toward the cortical draft's 0.56
      expect(cool.demonModifiers['arousal']).toBeLessThan(
        warm.demonModifiers['arousal']
      );
    });

    it('a strategy with no survivors yields empty signals', () => {
      const { signals } = transduceWith({ select: () => [] });

      expect(signals).toEqual({
        drives: [],
        salience: 0,
        demonModifiers: {},
        appraisalErrors: [],
      });
    });
  });

  // -----------------------------------------------------------------------
  // 12-14. Signal routing
  // -----------------------------------------------------------------------
  it('12. default router produces drives for 4 mapped dimensions', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    const signals = transducer.transduce(0.8);

    // 4 drives: valence→DA, arousal→NE, novelty→ACh, goal-relevance→5-HT
    expect(signals.drives).toHaveLength(4);

    const channels = signals.drives.map((d) => d.channel);
    expect(channels).toContain('dopamine');
    expect(channels).toContain('norepinephrine');
    expect(channels).toContain('acetylcholine');
    expect(channels).toContain('serotonin');
  });

  it('13. salience in signals comes from draft profile', () => {
    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.9 },
      { dimension: 'goal-relevance', check: () => 0.8 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    const signals = transducer.transduce(0);
    // High arousal * high goal-relevance → high salience
    expect(signals.salience).toBeGreaterThan(0.5);
  });

  it('14. demon modifiers contain all 5 dimensions', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    const signals = transducer.transduce(0.8);

    for (const dim of APPRAISAL_DIMENSIONS) {
      expect(dim in signals.demonModifiers).toBe(true);
    }
  });

  // -----------------------------------------------------------------------
  // 15-16. Gain hooks
  // -----------------------------------------------------------------------
  it('15. Dial→Transducer gain modulates dimension sensitivity', () => {
    const { gainHook, gainFunction } = attentionGainForDimension(
      'arousal',
      'norepinephrine'
    );

    // Simulate Dial applying gain from high NE effective level
    gainFunction.apply(0.9);

    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.5 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    // Without gain hook
    const noGain = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });
    const signalsNoGain = noGain.transduce(0);

    // With gain hook — arousal sensitivity should be amplified
    const withGain = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
      gainHooks: [gainHook],
    });
    const signalsWithGain = withGain.transduce(0);

    expect(signalsWithGain.demonModifiers['arousal']).toBeGreaterThan(
      signalsNoGain.demonModifiers['arousal']
    );
  });

  it('16. bidirectional flow: transducer drives Dial, Dial modulates transducer', () => {
    const { gainHook, gainFunction } = attentionGainForDimension(
      'arousal',
      'norepinephrine'
    );

    const config = createDefaultDialConfig();
    config.gains = [gainFunction];
    const dial = createDialController(config);

    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.6 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: dualRouteDraftStrategy(),
      router: createDefaultSignalRouter(),
      gainHooks: [gainHook],
    });

    // Step 1: Transduce → signals include NE drive
    const signals = transducer.transduce(0);
    const neDrive = signals.drives.find((d) => d.channel === 'norepinephrine');
    expect(neDrive).toBeDefined();

    // Step 2: Feed drive to Dial
    dial.drive(neDrive!);
    dial.tick(); // This applies gainFunction, which updates gainHook.gain

    // Step 3: gainHook should have been modified
    // NE effective level drives the gain
    expect(gainHook.gain).not.toBe(1.0);
  });

  // -----------------------------------------------------------------------
  // 17-19. Composition bridges
  // -----------------------------------------------------------------------
  it('17. appraisalAsBroadcast creates valid broadcast', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    const signals = transducer.transduce(0.8);

    const broadcast = appraisalAsBroadcast('hello', signals, 'transducer');
    expect(broadcast.content).toBe('hello');
    expect(broadcast.source).toBe('transducer');
    expect(broadcast.salience).toBe(signals.salience);
  });

  it('18. appraisalModulatedDemon scales bid strength by dimension modifier', () => {
    const baseDemon: Demon<number, number> = {
      evaluate: (input) => ({ output: input * 2, strength: 0.8 }),
    };

    let currentModifiers: Record<string, number> = { arousal: 0.5 };
    const modulated = appraisalModulatedDemon(
      baseDemon,
      () => currentModifiers,
      'arousal'
    );

    const bid = modulated.evaluate(10);
    expect(bid.output).toBe(20);
    expect(bid.strength).toBeCloseTo(0.4, 5); // 0.8 * 0.5

    // Change modifier
    currentModifiers = { arousal: 1.0 };
    const bid2 = modulated.evaluate(10);
    expect(bid2.strength).toBeCloseTo(0.8, 5); // 0.8 * 1.0
  });

  it('19. draftsAsSelfReport produces valid self-report', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    transducer.transduce(0.8);

    const report = draftsAsSelfReport(transducer);
    expect(report.source).toBe('afferent-transducer');
    expect(report.content).toHaveLength(2); // dual-route = 2 drafts
    expect(report.confidence).toBeGreaterThanOrEqual(0);
    expect(report.timestamp).toBeGreaterThan(0);
  });

  it('draftsAsSelfReport stamps the report from the injected clock', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.5));
    transducer.transduce(0.8);

    expect(draftsAsSelfReport(transducer, () => 1234).timestamp).toBe(1234);
  });

  it.each([
    { appraisalValence: 0, markerValence: -1 },
    { appraisalValence: 0.5, markerValence: 0 },
    { appraisalValence: 1, markerValence: 1 },
  ])(
    'appraisalToSomaticMarker maps valence $appraisalValence to $markerValence',
    ({ appraisalValence, markerValence }) => {
      const marker = appraisalToSomaticMarker({
        dimensions: {
          valence: appraisalValence,
          arousal: 0.7,
          novelty: 0.2,
          'goal-relevance': 0.4,
          conflict: 0.9,
        },
        salience: 0.28,
      });

      expect(marker).toEqual({
        valence: markerValence,
        arousal: 0.7,
        goalRelevance: 0.4,
      });
    }
  );

  it('appraisalToSomaticMarker converts the routed profile of a transduction', () => {
    const transducer = createAfferentTransducer({
      checks: fixedChecks({
        valence: 0.2,
        arousal: 0.8,
        novelty: 0.5,
        'goal-relevance': 0.6,
        conflict: 0,
      }),
      draftStrategy: dualRouteDraftStrategy(),
      router: createDefaultSignalRouter(winnerTakeAll()),
    });

    const marker = appraisalToSomaticMarker(transducer.transduce(0).profile!);

    // Cortical draft: valence 0.2, arousal 0.8 * 0.7, goal-relevance 0.6 * 1.3
    expect(marker.valence).toBeCloseTo(-0.6, 10);
    expect(marker.arousal).toBeCloseTo(0.56, 10);
    expect(marker.goalRelevance).toBeCloseTo(0.78, 10);
  });

  // -----------------------------------------------------------------------
  // 20-21. Anti-patterns (negative tests)
  // -----------------------------------------------------------------------
  it('20. singleton draft vs dual-route produces different downstream signals', () => {
    // The Singleton Interpretation anti-pattern: only one draft means
    // no downstream competition. Verify that dual-route produces
    // observably different behavior compared to a single-draft strategy.
    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: () => 0.8 },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.7 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const singletonStrategy: DraftStrategy = {
      draft(dimensions) {
        return [
          {
            profile: {
              dimensions: { ...dimensions },
              salience: dimensions['arousal'] * dimensions['goal-relevance'],
            },
            route: 'only',
            latency: 50,
          },
        ];
      },
    };

    const singleton = createAfferentTransducer({
      checks,
      draftStrategy: singletonStrategy,
      router: createDefaultSignalRouter(),
    });

    const dualRoute = createAfferentTransducer({
      checks,
      draftStrategy: dualRouteDraftStrategy(),
      router: createDefaultSignalRouter(),
    });

    singleton.transduce(0);
    dualRoute.transduce(0);

    // Singleton produces 1 draft, dual-route produces 2
    expect(singleton.lastDrafts).toHaveLength(1);
    expect(dualRoute.lastDrafts).toHaveLength(2);

    // The dual-route drafts rescale arousal — their blend differs
    // from the unmodified singleton
    const singletonArousalDrive = singleton.transduce(0).drives.find(
      (d) => d.channel === 'norepinephrine'
    )!;
    const dualRouteArousalDrive = dualRoute.transduce(0).drives.find(
      (d) => d.channel === 'norepinephrine'
    )!;
    expect(dualRouteArousalDrive.magnitude).not.toBe(singletonArousalDrive.magnitude);
  });

  it('21. dimension independence: changing one check does not affect others', () => {
    let valenceValue = 0.5;
    const checks: TransductionCheck<number>[] = [
      { dimension: 'valence', check: () => valenceValue },
      { dimension: 'arousal', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: nDraftStrategy(2),
      router: createDefaultSignalRouter(),
    });

    const signals1 = transducer.transduce(0);
    const novelty1 = signals1.demonModifiers['novelty'];

    // Change valence
    valenceValue = 0.9;
    const signals2 = transducer.transduce(0);
    const novelty2 = signals2.demonModifiers['novelty'];

    // Novelty should be unchanged (no cross-dimension contamination)
    expect(novelty2).toBe(novelty1);
  });

  // -----------------------------------------------------------------------
  // 22. Multi-tick stability
  // -----------------------------------------------------------------------
  it('22. 50-tick stability under varying inputs', () => {
    const transducer = createAfferentTransducer(minimalConfig(0.3));

    for (let i = 0; i < 50; i++) {
      const input = Math.sin(i * 0.2) * 0.5 + 0.5;
      const signals = transducer.transduce(input);

      // All values should remain bounded
      expect(signals.salience).toBeGreaterThanOrEqual(0);
      expect(signals.salience).toBeLessThanOrEqual(1);
      for (const drive of signals.drives) {
        expect(drive.magnitude).toBeGreaterThanOrEqual(-1);
        expect(drive.magnitude).toBeLessThanOrEqual(1);
      }
      expect(transducer.lastDrafts.length).toBeGreaterThanOrEqual(2);
    }
  });

  // -----------------------------------------------------------------------
  // 23. Full composition cycle
  // -----------------------------------------------------------------------
  it('23. Input→Transducer→Dial→downstream modulation', () => {
    let precision = 0;
    const config = createDefaultDialConfig();
    const { gainHook, gainFunction: arousalGain } = attentionGainForDimension(
      'arousal',
      'norepinephrine'
    );
    config.gains = [
      arousalGain,
      {
        channel: 'norepinephrine',
        targetParam: 'predictiveLoop.precision',
        apply(effective) {
          precision = 0.1 + effective * 0.9;
        },
      },
    ];
    const dial = createDialController(config);

    const checks: TransductionCheck<number>[] = [
      { dimension: 'arousal', check: (input: number) => input },
      { dimension: 'valence', check: () => 0.5 },
      { dimension: 'novelty', check: () => 0.5 },
      { dimension: 'goal-relevance', check: () => 0.5 },
      { dimension: 'conflict', check: () => 0.0 },
    ];

    const transducer = createAfferentTransducer({
      checks,
      draftStrategy: dualRouteDraftStrategy(),
      router: createDefaultSignalRouter(),
      gainHooks: [gainHook],
    });

    // Baseline tick
    dial.tick();
    const baselinePrecision = precision;

    // High-arousal input → transducer drives NE
    const signals = transducer.transduce(0.9);
    for (const drive of signals.drives) {
      dial.drive(drive);
    }
    dial.tick();

    // NE should have been boosted, increasing precision
    expect(precision).toBeGreaterThan(baselinePrecision);
  });
});
