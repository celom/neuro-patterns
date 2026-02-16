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
    expect(result.pipelineTrace).toHaveLength(6);
  });

  it('pipeline trace records all 6 stages in order', () => {
    const pipeline = createTriagePipeline();
    const event = makeEvent();
    const result = pipeline.process(event);

    const stages = result.pipelineTrace.map((s) => s.stage);
    expect(stages).toEqual([
      'repertoire',
      'pandemonium',
      'workspace',
      'memory',
      'predictor',
      'observer',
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

  it('getStageStates returns valid state for all stages', () => {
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
    expect(ALL_TEMPLATES.map((t) => t.channel)).toContain(event.channel);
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
});
