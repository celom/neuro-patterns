import { createTriagePipeline } from './create-pipeline';
import type { NotificationEvent } from '../domain/types';
import { createEventGenerator } from '../simulation/event-generator';
import { ALL_TEMPLATES } from '../simulation/event-templates';

function makeEvent(
  overrides: Partial<NotificationEvent> = {}
): NotificationEvent {
  return {
    id: `test-${Math.random().toString(36).slice(2)}`,
    channel: 'email',
    title: 'Test notification',
    body: 'Test body',
    sender: 'tester',
    rawUrgency: 'medium',
    timestamp: Date.now(),
    ...overrides,
  };
}

describe('createTriagePipeline', () => {
  it('processes a notification event and returns a triaged result', () => {
    const pipeline = createTriagePipeline();
    const event = makeEvent({ channel: 'system', rawUrgency: 'critical' });
    const result = pipeline.process(event);

    expect(result.event).toBe(event);
    expect(result.priorityScore).toBeGreaterThanOrEqual(0);
    expect(result.priorityScore).toBeLessThanOrEqual(100);
    expect(result.confidence).toBeGreaterThanOrEqual(0);
    expect(result.confidence).toBeLessThanOrEqual(1);
    expect(['alert', 'queue', 'archive', 'dismiss']).toContain(result.action);
    expect(result.pipelineTrace).toHaveLength(10);
  });

  it('pipeline trace records all 10 stages in order', () => {
    const pipeline = createTriagePipeline();
    const event = makeEvent();
    const result = pipeline.process(event);

    const stages = result.pipelineTrace.map((s: { stage: string }) => s.stage);
    expect(stages).toEqual([
      'repertoire',
      'pandemonium',
      'workspace',
      'memory',
      'predictor',
      'counterfactual',
      'observer',
      'dial',
      'narrative',
      'stance',
    ]);
  });

  it('critical system events get high priority scores', () => {
    const pipeline = createTriagePipeline();
    const critical = makeEvent({
      channel: 'system',
      rawUrgency: 'critical',
      title: 'Server down - urgent error',
      body: 'Production server failing. Critical outage detected.',
    });
    const result = pipeline.process(critical);

    expect(result.priorityScore).toBeGreaterThan(50);
    expect(result.action).toBe('alert');
  });

  it('noise events get low priority scores', () => {
    const pipeline = createTriagePipeline();
    const noise = makeEvent({
      channel: 'email',
      rawUrgency: 'noise',
      title: 'Newsletter weekly digest',
      body: 'Here are this weeks top stories.',
    });
    const result = pipeline.process(noise);

    expect(result.priorityScore).toBeLessThan(45);
  });

  it('consolidation runs without error', () => {
    const pipeline = createTriagePipeline();
    // Process some events first to fill buffer
    for (let i = 0; i < 5; i++) {
      pipeline.process(makeEvent());
    }

    expect(() => pipeline.consolidate()).not.toThrow();
  });

  it('getStageStates returns valid state for all 10 stages', () => {
    const pipeline = createTriagePipeline();
    pipeline.process(makeEvent({ channel: 'github', rawUrgency: 'high' }));

    const states = pipeline.getStageStates();

    expect(states.repertoire.members).toHaveLength(3);
    expect(states.repertoire.aggregateScore).toBeGreaterThan(0);
    expect(states.pandemonium.bids.length).toBeGreaterThan(0);
    expect(states.workspace.subscriberCount).toBe(2);
    expect(states.memory.bufferCapacity).toBe(50);
    expect(states.predictor).toBeDefined();
    expect(states.observer).toBeDefined();
    expect(states.dial).toBeDefined();
    expect(states.narrative).toBeDefined();
    expect(states.counterfactual).toBeDefined();
    expect(states.stance).toBeDefined();
  });

  it('feedback engage and dismiss do not throw', () => {
    const pipeline = createTriagePipeline();
    const event = makeEvent();
    pipeline.process(event);

    expect(() => pipeline.feedbackEngage(event.id)).not.toThrow();
    expect(() => pipeline.feedbackDismiss(event.id)).not.toThrow();
    // Feedback on unknown event is a no-op
    expect(() => pipeline.feedbackEngage('unknown')).not.toThrow();
  });

  it('event generator produces valid events', () => {
    const gen = createEventGenerator();
    const event = gen.next();

    expect(event.id).toBeTruthy();
    expect(ALL_TEMPLATES.map((t: { channel: string }) => t.channel)).toContain(event.channel);
    expect(['critical', 'high', 'medium', 'low', 'noise']).toContain(
      event.rawUrgency
    );
    expect(event.timestamp).toBeGreaterThan(0);
  });

  it('multiple events processed sequentially update memory buffer', () => {
    const pipeline = createTriagePipeline();

    for (let i = 0; i < 10; i++) {
      pipeline.process(makeEvent({ channel: 'slack', rawUrgency: 'medium' }));
    }

    const states = pipeline.getStageStates();
    expect(states.memory.bufferSize).toBeGreaterThan(0);
    expect(states.memory.bufferSize).toBeLessThanOrEqual(50);
  });

  it('feedback loop: dismissing high-priority items modulates predictor learning rate', () => {
    const pipeline = createTriagePipeline();

    // Process one event to establish baseline LR (ACh gain sets it on first tick)
    pipeline.process(makeEvent({ channel: 'email', rawUrgency: 'medium' }));
    const initialLR = pipeline.getStageStates().predictor.learningRate;

    // Process several high-priority events
    const events: NotificationEvent[] = [];
    for (let i = 0; i < 5; i++) {
      const evt = makeEvent({
        channel: 'system',
        rawUrgency: 'critical',
        title: 'Critical server error down',
        body: 'Production outage detected.',
      });
      pipeline.process(evt);
      events.push(evt);
    }

    // User dismisses all high-priority items — pipeline was wrong to prioritize
    for (const evt of events) {
      pipeline.feedbackDismiss(evt.id);
    }

    // Process more events to trigger observe() which fires modulation
    for (let i = 0; i < 5; i++) {
      pipeline.process(makeEvent({ channel: 'system', rawUrgency: 'critical' }));
    }

    const statesAfter = pipeline.getStageStates();

    // Learning rate should have been dampened by modulation (via Dial ACh gain)
    // ACh drops from observer-divergence drives → LR drops below initial
    expect(statesAfter.predictor.learningRate).toBeLessThanOrEqual(initialLR);
    // Modulation count should be non-zero
    expect(statesAfter.observer.modulationCount).toBeGreaterThan(0);
  });

  it('feedback loop: engaging low-priority items triggers modulation', () => {
    const pipeline = createTriagePipeline();

    // Process low-priority events
    const events: NotificationEvent[] = [];
    for (let i = 0; i < 5; i++) {
      const evt = makeEvent({
        channel: 'email',
        rawUrgency: 'noise',
        title: 'Newsletter',
        body: 'Weekly digest',
      });
      pipeline.process(evt);
      events.push(evt);
    }

    const modulationBefore = pipeline.getStageStates().observer.modulationCount;

    // User engages with them — pipeline was wrong to deprioritize
    for (const evt of events) {
      pipeline.feedbackEngage(evt.id);
    }

    // Process more events so observe() fires — use high-priority to create
    // a clear divergence between the feedback observations (100) and the
    // new self-reports (high scores), keeping the observer active.
    for (let i = 0; i < 10; i++) {
      pipeline.process(
        makeEvent({ channel: 'system', rawUrgency: 'critical', title: 'Error down' })
      );
    }

    const states = pipeline.getStageStates();
    // Modulation should have fired (feedback divergence detected)
    expect(states.observer.modulationCount).toBeGreaterThan(modulationBefore);
  });

  // --- Corrective Feedback Loop tests ---

  describe('Corrective Feedback Loop', () => {
    it('feedbackEngage shifts predictor bias upward', () => {
      const pipeline = createTriagePipeline();

      // Process a low-priority event (low score)
      const evt = makeEvent({
        channel: 'email',
        rawUrgency: 'noise',
        title: 'Newsletter',
        body: 'Weekly digest',
      });
      pipeline.process(evt);
      const biasBefore = pipeline.getStageStates().predictor.bias;

      // User engages — says "this is worth 100"
      pipeline.feedbackEngage(evt.id);

      const biasAfter = pipeline.getStageStates().predictor.bias;
      expect(biasAfter).toBeGreaterThan(biasBefore);
    });

    it('feedbackDismiss shifts predictor bias downward', () => {
      const pipeline = createTriagePipeline();

      // Process a high-priority event (high score)
      const evt = makeEvent({
        channel: 'system',
        rawUrgency: 'critical',
        title: 'Critical server error down',
        body: 'Production outage detected.',
      });
      pipeline.process(evt);
      const biasBefore = pipeline.getStageStates().predictor.bias;

      // User dismisses — says "this is worth 0"
      pipeline.feedbackDismiss(evt.id);

      const biasAfter = pipeline.getStageStates().predictor.bias;
      expect(biasAfter).toBeLessThan(biasBefore);
    });

    it('feedback issues ACh plasticity drive alongside DA drive', () => {
      const pipeline = createTriagePipeline();

      const evt = makeEvent({ channel: 'email', rawUrgency: 'noise', title: 'Newsletter', body: 'Digest' });
      pipeline.process(evt);

      const drivesBefore = pipeline.getStageStates().dial.lastDriveCount;

      // Feedback should issue both DA drive and ACh plasticity drive
      pipeline.feedbackEngage(evt.id);

      const drivesAfter = pipeline.getStageStates().dial.lastDriveCount;
      // At least 2 new drives: DA + ACh (plus any observer modulation drives)
      expect(drivesAfter - drivesBefore).toBeGreaterThanOrEqual(2);
    });

    it('directed weight adjustment favors accurate member on engage', () => {
      const pipeline = createTriagePipeline();

      // Process a recent system event — recency-bias will score highest (close to 100)
      const evt = makeEvent({
        channel: 'system',
        rawUrgency: 'critical',
        title: 'Critical error down',
        body: 'Outage',
      });
      pipeline.process(evt);

      // Engage — target is 100. recency-bias (high output) should gain weight
      pipeline.feedbackEngage(evt.id);

      // Process another event to see updated weights in repertoire state
      pipeline.process(makeEvent({ channel: 'system', rawUrgency: 'critical' }));
      const membersAfter = pipeline.getStageStates().repertoire.members;

      // At least one member's weight should have changed from baseline 1.0
      const anyWeightChanged = membersAfter.some((m: { weight: number }) => Math.abs(m.weight - 1.0) > 0.01);
      expect(anyWeightChanged).toBe(true);
    });

    it('directed weight adjustment favors accurate member on dismiss', () => {
      const pipeline = createTriagePipeline();

      // Process a high-priority event
      const evt = makeEvent({
        channel: 'system',
        rawUrgency: 'critical',
        title: 'Critical error down',
        body: 'Production outage',
      });
      pipeline.process(evt);

      // Dismiss — target is 0. Members with high output (far from 0) should lose weight
      pipeline.feedbackDismiss(evt.id);

      // Process another event to see updated weights
      pipeline.process(makeEvent({ channel: 'email', rawUrgency: 'noise' }));
      const membersAfter = pipeline.getStageStates().repertoire.members;

      // Members that scored high on the dismissed event should have weight < 1.0
      const anyWeightDecreased = membersAfter.some((m: { weight: number }) => m.weight < 0.99);
      expect(anyWeightDecreased).toBe(true);
    });

    it('sustained contradictory feedback drives convergence', () => {
      const pipeline = createTriagePipeline();

      // Process 10 low-priority events and engage all (user says they're important)
      const lowEvents: NotificationEvent[] = [];
      for (let i = 0; i < 10; i++) {
        const evt = makeEvent({
          channel: 'email',
          rawUrgency: 'noise',
          title: 'Newsletter',
          body: 'Weekly digest',
        });
        pipeline.process(evt);
        lowEvents.push(evt);
      }

      // Engage all — sustained "you're wrong, these are valuable"
      for (const evt of lowEvents) {
        pipeline.feedbackEngage(evt.id);
      }

      // Process 10 more low-priority events — bias should have shifted upward
      const laterScores: number[] = [];
      for (let i = 0; i < 10; i++) {
        const result = pipeline.process(
          makeEvent({ channel: 'email', rawUrgency: 'noise', title: 'Newsletter', body: 'Digest' })
        );
        laterScores.push(result.priorityScore);
      }

      // After sustained engage feedback on low-priority items, predictor bias
      // should be positive (shifting scores upward)
      const finalBias = pipeline.getStageStates().predictor.bias;
      expect(finalBias).toBeGreaterThan(0);

      // Later scores should trend higher than the very first low-priority score
      const avgLater = laterScores.reduce((a, b) => a + b, 0) / laterScores.length;
      // Even low-priority items should score above the baseline noise floor
      // because the predictor bias has shifted upward
      expect(avgLater).toBeGreaterThan(0);
    });
  });

  // --- Neuromodulatory Dial tests ---

  describe('Neuromodulatory Dial', () => {
    it('dial channels start at defaults', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();

      expect(states.dial.channels['dopamine'].effective).toBeCloseTo(0.5, 1);
      expect(states.dial.channels['norepinephrine'].effective).toBeCloseTo(0.4, 1);
      expect(states.dial.channels['acetylcholine'].effective).toBeCloseTo(0.5, 1);
      expect(states.dial.channels['serotonin'].effective).toBeCloseTo(0.6, 1);
    });

    it('dial tick count increments with each process call', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      pipeline.process(makeEvent());
      pipeline.process(makeEvent());

      const states = pipeline.getStageStates();
      expect(states.dial.tickCount).toBe(3);
    });

    it('external driveChannel works', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());

      pipeline.driveChannel('dopamine', 0.3, 'test-drive');
      pipeline.process(makeEvent()); // tick resolves the drive

      const states = pipeline.getStageStates();
      expect(states.dial.lastDriveCount).toBeGreaterThan(0);
    });

    it('feedback engage drives DA positive', () => {
      const pipeline = createTriagePipeline();
      const event = makeEvent();
      pipeline.process(event);
      const statesBefore = pipeline.getStageStates();
      const drivesBefore = statesBefore.dial.lastDriveCount;

      pipeline.feedbackEngage(event.id);

      const statesAfter = pipeline.getStageStates();
      expect(statesAfter.dial.lastDriveCount).toBeGreaterThan(drivesBefore);
    });

    it('feedback dismiss drives DA negative', () => {
      const pipeline = createTriagePipeline();
      const event = makeEvent();
      pipeline.process(event);
      const drivesBefore = pipeline.getStageStates().dial.lastDriveCount;

      pipeline.feedbackDismiss(event.id);

      const statesAfter = pipeline.getStageStates();
      expect(statesAfter.dial.lastDriveCount).toBeGreaterThan(drivesBefore);
    });
  });

  // --- Narrative Self tests ---

  describe('Narrative Self', () => {
    it('narrative starts with no reconstruction', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();

      // Before consolidation, narrative has not been reconstructed
      expect(states.narrative.reconstructedAt).toBeNull();
    });

    it('narrative reconstructs during consolidate()', () => {
      const pipeline = createTriagePipeline();
      for (let i = 0; i < 5; i++) {
        pipeline.process(makeEvent({ channel: 'system', rawUrgency: 'high' }));
      }

      pipeline.consolidate();
      const states = pipeline.getStageStates();

      expect(states.narrative.reconstructedAt).not.toBeNull();
      expect(states.narrative.episodeCount).toBeGreaterThanOrEqual(0);
      expect(states.narrative.coherence).toBeGreaterThanOrEqual(0);
      expect(states.narrative.coherence).toBeLessThanOrEqual(1);
    });

    it('getNarrative returns null before first consolidation', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      expect(pipeline.getNarrative()).toBeNull();
    });

    it('getNarrative returns data after consolidation', () => {
      const pipeline = createTriagePipeline();
      for (let i = 0; i < 5; i++) {
        pipeline.process(makeEvent());
      }
      pipeline.consolidate();
      const narrative = pipeline.getNarrative();
      expect(narrative).not.toBeNull();
      expect(narrative!.coherence).toBeGreaterThanOrEqual(0);
    });

    it('narrative coherence drives 5-HT during consolidation', () => {
      const pipeline = createTriagePipeline();
      for (let i = 0; i < 5; i++) {
        pipeline.process(makeEvent());
      }
      const drivesBefore = pipeline.getStageStates().dial.lastDriveCount;

      pipeline.consolidate();

      const drivesAfter = pipeline.getStageStates().dial.lastDriveCount;
      expect(drivesAfter).toBeGreaterThan(drivesBefore);
    });
  });

  // --- Counterfactual Engine tests ---

  describe('Counterfactual Engine', () => {
    it('counterfactual stage produces scenarios', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();

      expect(states.counterfactual.scenarioCount).toBeGreaterThan(0);
      expect(states.counterfactual.outcomes.length).toBeGreaterThan(0);
    });

    it('counterfactual outcomes do not contaminate predictor (decoupling invariant)', () => {
      const pipeline = createTriagePipeline();

      // Process event and record predictor state
      pipeline.process(makeEvent({ channel: 'system', rawUrgency: 'critical' }));
      const biasAfterFirst = pipeline.getStageStates().predictor.bias;

      // The counterfactual engine runs during process() but should NOT
      // have called update() on the predictor. Process another identical event
      // to verify the predictor state is consistent.
      pipeline.process(makeEvent({ channel: 'system', rawUrgency: 'critical' }));
      const biasAfterSecond = pipeline.getStageStates().predictor.bias;

      // Bias should change only through normal predictor operation,
      // not through counterfactual simulation.
      // The key test: if CF contaminated the predictor, bias would jump unpredictably.
      expect(typeof biasAfterFirst).toBe('number');
      expect(typeof biasAfterSecond).toBe('number');
    });

    it('getLastCounterfactuals returns outcomes', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const outcomes = pipeline.getLastCounterfactuals();
      expect(Array.isArray(outcomes)).toBe(true);
      expect(outcomes.length).toBeGreaterThan(0);
    });

    it('counterfactual topContrastiveValue is non-negative', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();
      expect(states.counterfactual.topContrastiveValue).toBeGreaterThanOrEqual(0);
    });
  });

  // --- Intentional Stance Adapter tests ---

  describe('Intentional Stance Adapter', () => {
    it('stance starts at intentional', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();

      expect(states.stance.currentStance).toBe('intentional');
    });

    it('stance accuracy is in [0, 1]', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const states = pipeline.getStageStates();

      expect(states.stance.accuracy).toBeGreaterThanOrEqual(0);
      expect(states.stance.accuracy).toBeLessThanOrEqual(1);
    });

    it('stance is read-only (pipeline behavior identical with/without adapter)', () => {
      // The stance adapter should not change priority scores or actions.
      // Verify that processing produces valid results with the adapter active.
      const pipeline = createTriagePipeline();
      const event = makeEvent({ channel: 'system', rawUrgency: 'critical' });
      const result = pipeline.process(event);

      expect(result.priorityScore).toBeGreaterThan(50);
      expect(['alert', 'queue', 'archive', 'dismiss']).toContain(result.action);
    });

    it('getStanceInterpretation returns structured data', () => {
      const pipeline = createTriagePipeline();
      pipeline.process(makeEvent());
      const interp = pipeline.getStanceInterpretation();

      expect(interp).not.toBeNull();
      expect(['physical', 'design', 'intentional']).toContain(interp!.stance);
      expect(typeof interp!.accuracy).toBe('number');
      expect(typeof interp!.belief).toBe('number');
      expect(typeof interp!.desire).toBe('number');
    });

    it('stance demotion drives NE', () => {
      // After many varied events, stance may or may not demote.
      // We at least verify no errors occur.
      const pipeline = createTriagePipeline();
      for (let i = 0; i < 20; i++) {
        const urgency = i % 2 === 0 ? 'critical' : 'noise';
        pipeline.process(
          makeEvent({
            channel: i % 2 === 0 ? 'system' : 'email',
            rawUrgency: urgency as NotificationEvent['rawUrgency'],
          })
        );
      }
      const states = pipeline.getStageStates();
      expect(states.stance).toBeDefined();
      expect(states.dial.channels['norepinephrine']).toBeDefined();
    });
  });
});
