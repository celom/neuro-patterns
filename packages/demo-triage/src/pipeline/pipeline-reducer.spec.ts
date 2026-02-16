import { pipelineReducer, INITIAL_STATE } from './pipeline-reducer';
import type { NotificationEvent, TriagedNotification } from '../domain/types';

function makeEvent(id = 'evt-1'): NotificationEvent {
  return {
    id,
    channel: 'slack',
    title: 'Test',
    body: 'Body',
    sender: 'tester',
    rawUrgency: 'medium',
    timestamp: Date.now(),
  };
}

function makeTriaged(
  event: NotificationEvent,
  action: TriagedNotification['action'] = 'queue'
): TriagedNotification {
  return {
    event,
    priorityScore: 55,
    action,
    confidence: 0.8,
    pipelineTrace: [],
  };
}

describe('pipelineReducer', () => {
  it('starts with initial state', () => {
    expect(INITIAL_STATE.running).toBe(false);
    expect(INITIAL_STATE.events).toEqual([]);
    expect(INITIAL_STATE.triaged).toEqual([]);
    expect(INITIAL_STATE.stats.totalProcessed).toBe(0);
  });

  it('EVENT_ARRIVED prepends event to events list', () => {
    const event = makeEvent();
    const state = pipelineReducer(INITIAL_STATE, {
      type: 'EVENT_ARRIVED',
      event,
    });
    expect(state.events).toHaveLength(1);
    expect(state.events[0]).toBe(event);
    expect(state.lastEventTimestamp).toBe(event.timestamp);
  });

  it('EVENT_TRIAGED updates triaged list and stats', () => {
    const event = makeEvent();
    const result = makeTriaged(event, 'alert');
    const state = pipelineReducer(INITIAL_STATE, {
      type: 'EVENT_TRIAGED',
      result,
    });
    expect(state.triaged).toHaveLength(1);
    expect(state.stats.totalProcessed).toBe(1);
    expect(state.stats.alertCount).toBe(1);
    expect(state.stats.avgPriority).toBe(55);
  });

  it('USER_ENGAGED removes the event from triaged', () => {
    const event = makeEvent('evt-engage');
    const result = makeTriaged(event);
    let state = pipelineReducer(INITIAL_STATE, {
      type: 'EVENT_TRIAGED',
      result,
    });
    state = pipelineReducer(state, {
      type: 'USER_ENGAGED',
      eventId: 'evt-engage',
    });
    expect(state.triaged).toHaveLength(0);
  });

  it('USER_DISMISSED removes the event from triaged', () => {
    const event = makeEvent('evt-dismiss');
    const result = makeTriaged(event);
    let state = pipelineReducer(INITIAL_STATE, {
      type: 'EVENT_TRIAGED',
      result,
    });
    state = pipelineReducer(state, {
      type: 'USER_DISMISSED',
      eventId: 'evt-dismiss',
    });
    expect(state.triaged).toHaveLength(0);
  });

  it('TOGGLE_RUNNING toggles running state', () => {
    const state = pipelineReducer(INITIAL_STATE, { type: 'TOGGLE_RUNNING' });
    expect(state.running).toBe(true);
    const state2 = pipelineReducer(state, { type: 'TOGGLE_RUNNING' });
    expect(state2.running).toBe(false);
  });

  it('SET_SPEED updates speed', () => {
    const state = pipelineReducer(INITIAL_STATE, {
      type: 'SET_SPEED',
      speed: 5,
    });
    expect(state.speed).toBe(5);
  });

  it('CONSOLIDATION_CYCLE increments count', () => {
    const state = pipelineReducer(INITIAL_STATE, {
      type: 'CONSOLIDATION_CYCLE',
    });
    expect(state.consolidationCount).toBe(1);
  });

  it('RESET returns initial state', () => {
    let state = pipelineReducer(INITIAL_STATE, { type: 'TOGGLE_RUNNING' });
    state = pipelineReducer(state, {
      type: 'EVENT_ARRIVED',
      event: makeEvent(),
    });
    state = pipelineReducer(state, { type: 'RESET' });
    expect(state).toEqual(INITIAL_STATE);
  });

  it('limits events list to 50', () => {
    let state = INITIAL_STATE;
    for (let i = 0; i < 60; i++) {
      state = pipelineReducer(state, {
        type: 'EVENT_ARRIVED',
        event: makeEvent(`evt-${i}`),
      });
    }
    expect(state.events).toHaveLength(50);
  });
});
