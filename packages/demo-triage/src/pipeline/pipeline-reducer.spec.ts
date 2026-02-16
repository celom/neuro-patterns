import { pipelineReducer, INITIAL_STATE } from './pipeline-reducer';
import type { NotificationEvent, TriagedNotification } from '../domain/types';
import type { StageStates } from './create-pipeline';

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

  describe('modelImpact', () => {
    function makeStageStates(
      overrides: Partial<{
        bias: number;
        learningRate: number;
        modulationCount: number;
        avgMagnitude: number;
      }> = {}
    ): StageStates {
      return {
        repertoire: {
          members: [
            { id: 'a', output: 50, weight: 1 },
            { id: 'b', output: 50, weight: 1 },
            { id: 'c', output: 50, weight: 1 },
          ],
          aggregateScore: 50,
          disagreement: 0,
        },
        pandemonium: { bids: [], winnerOutput: null },
        workspace: { lastBroadcast: null, subscriberCount: 2 },
        memory: {
          bufferSize: 0,
          bufferCapacity: 50,
          recentTraces: [],
          lastReplaySize: 0,
        },
        predictor: {
          prediction: 0,
          actual: 0,
          error: 0,
          bias: overrides.bias ?? 0,
          learningRate: overrides.learningRate ?? 0.05,
        },
        observer: {
          divergenceCount: 0,
          avgMagnitude: overrides.avgMagnitude ?? 0,
          lastModulation: null,
          modulationCount: overrides.modulationCount ?? 0,
          reportsCount: 0,
          observationsCount: 0,
        },
        dial: {
          channels: {
            dopamine: { tonic: 0.5, phasic: 0, effective: 0.5 },
            norepinephrine: { tonic: 0.4, phasic: 0, effective: 0.4 },
            acetylcholine: { tonic: 0.5, phasic: 0, effective: 0.5 },
            serotonin: { tonic: 0.6, phasic: 0, effective: 0.6 },
          },
          lastDriveCount: 0,
          tickCount: 0,
        },
        narrative: {
          episodeCount: 0,
          totalSalience: 0,
          coherence: 1,
          reconstructedAt: null,
        },
        counterfactual: {
          scenarioCount: 0,
          topContrastiveValue: 0,
          outcomes: [],
        },
        stance: {
          currentStance: 'intentional',
          accuracy: 1,
          belief: 50,
          beliefConfidence: 0,
          desire: 50,
          desireStrength: 0,
          prediction: 50,
        },
      };
    }

    it('STAGE_UPDATED populates modelImpact.history', () => {
      const state = pipelineReducer(INITIAL_STATE, {
        type: 'STAGE_UPDATED',
        stageStates: makeStageStates(),
      });
      expect(state.modelImpact.history).toHaveLength(1);
      expect(state.modelImpact.history[0].tick).toBe(0);
    });

    it('STAGE_UPDATED computes drifts from stage states', () => {
      const state = pipelineReducer(INITIAL_STATE, {
        type: 'STAGE_UPDATED',
        stageStates: makeStageStates({ bias: 10, learningRate: 0.025 }),
      });
      expect(state.modelImpact.drifts.bias).toBeCloseTo(0.5);
      expect(state.modelImpact.drifts.learningRate).toBeCloseTo(0.5);
    });

    it('history does not exceed 100 entries', () => {
      let state = INITIAL_STATE;
      for (let i = 0; i < 110; i++) {
        state = pipelineReducer(state, {
          type: 'STAGE_UPDATED',
          stageStates: makeStageStates({ bias: i * 0.1 }),
        });
      }
      expect(state.modelImpact.history).toHaveLength(100);
    });

    it('RESET clears modelImpact', () => {
      let state = pipelineReducer(INITIAL_STATE, {
        type: 'STAGE_UPDATED',
        stageStates: makeStageStates({ bias: 5 }),
      });
      state = pipelineReducer(state, { type: 'RESET' });
      expect(state.modelImpact.history).toEqual([]);
      expect(state.modelImpact.compositeScore).toBe(0);
    });
  });
});
