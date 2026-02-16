import type {
  NotificationEvent,
  TriagedNotification,
} from '../domain/types';
import type { StageStates } from './create-pipeline';
import type { ModelImpactState } from '../domain/model-impact-types';
import {
  INITIAL_MODEL_IMPACT,
  extractSnapshot,
  computeDrifts,
  computeComposite,
} from './model-impact';

export interface PipelineState {
  running: boolean;
  speed: 1 | 2 | 5;
  events: NotificationEvent[];
  triaged: TriagedNotification[];
  stageStates: StageStates | null;
  stats: {
    totalProcessed: number;
    alertCount: number;
    queueCount: number;
    archiveCount: number;
    dismissCount: number;
    avgPriority: number;
    avgConfidence: number;
  };
  consolidationCount: number;
  userFeedback: { engagedCount: number; dismissedCount: number };
  lastEventTimestamp: number | null;
  sensitivity: number;
  modelImpact: ModelImpactState;
}

export type PipelineAction =
  | { type: 'EVENT_ARRIVED'; event: NotificationEvent }
  | { type: 'EVENT_TRIAGED'; result: TriagedNotification }
  | { type: 'USER_ENGAGED'; eventId: string }
  | { type: 'USER_DISMISSED'; eventId: string }
  | { type: 'STAGE_UPDATED'; stageStates: StageStates }
  | { type: 'CONSOLIDATION_CYCLE' }
  | { type: 'TOGGLE_RUNNING' }
  | { type: 'SET_SPEED'; speed: 1 | 2 | 5 }
  | { type: 'SET_SENSITIVITY'; sensitivity: number }
  | { type: 'RESET' };

export const INITIAL_STATE: PipelineState = {
  running: false,
  speed: 1,
  events: [],
  triaged: [],
  stageStates: null,
  stats: {
    totalProcessed: 0,
    alertCount: 0,
    queueCount: 0,
    archiveCount: 0,
    dismissCount: 0,
    avgPriority: 0,
    avgConfidence: 0,
  },
  consolidationCount: 0,
  userFeedback: { engagedCount: 0, dismissedCount: 0 },
  lastEventTimestamp: null,
  sensitivity: 50,
  modelImpact: INITIAL_MODEL_IMPACT,
};

function updateStats(
  prev: PipelineState['stats'],
  result: TriagedNotification
): PipelineState['stats'] {
  const n = prev.totalProcessed + 1;
  return {
    totalProcessed: n,
    alertCount: prev.alertCount + (result.action === 'alert' ? 1 : 0),
    queueCount: prev.queueCount + (result.action === 'queue' ? 1 : 0),
    archiveCount: prev.archiveCount + (result.action === 'archive' ? 1 : 0),
    dismissCount: prev.dismissCount + (result.action === 'dismiss' ? 1 : 0),
    avgPriority:
      (prev.avgPriority * prev.totalProcessed + result.priorityScore) / n,
    avgConfidence:
      (prev.avgConfidence * prev.totalProcessed + result.confidence) / n,
  };
}

export function pipelineReducer(
  state: PipelineState,
  action: PipelineAction
): PipelineState {
  switch (action.type) {
    case 'EVENT_ARRIVED':
      return {
        ...state,
        events: [action.event, ...state.events].slice(0, 50),
        lastEventTimestamp: action.event.timestamp,
      };

    case 'EVENT_TRIAGED':
      return {
        ...state,
        triaged: [action.result, ...state.triaged].slice(0, 100),
        stats: updateStats(state.stats, action.result),
      };

    case 'USER_ENGAGED': {
      const item = state.triaged.find((t) => t.event.id === action.eventId);
      if (!item) return state;
      return {
        ...state,
        triaged: state.triaged.filter((t) => t.event.id !== action.eventId),
        userFeedback: {
          ...state.userFeedback,
          engagedCount: state.userFeedback.engagedCount + 1,
        },
      };
    }

    case 'USER_DISMISSED': {
      const item = state.triaged.find((t) => t.event.id === action.eventId);
      if (!item) return state;
      return {
        ...state,
        triaged: state.triaged.filter((t) => t.event.id !== action.eventId),
        userFeedback: {
          ...state.userFeedback,
          dismissedCount: state.userFeedback.dismissedCount + 1,
        },
      };
    }

    case 'STAGE_UPDATED': {
      const tick = state.modelImpact.history.length;
      const snapshot = extractSnapshot(action.stageStates, tick);
      const history = [...state.modelImpact.history, snapshot].slice(-100);
      const drifts = computeDrifts(snapshot, state.stats.totalProcessed);
      const compositeScore = computeComposite(
        drifts,
        state.userFeedback,
        state.stats.totalProcessed
      );
      return {
        ...state,
        stageStates: action.stageStates,
        modelImpact: { history, compositeScore, drifts },
      };
    }

    case 'CONSOLIDATION_CYCLE':
      return {
        ...state,
        consolidationCount: state.consolidationCount + 1,
      };

    case 'TOGGLE_RUNNING':
      return {
        ...state,
        running: !state.running,
      };

    case 'SET_SPEED':
      return {
        ...state,
        speed: action.speed,
      };

    case 'SET_SENSITIVITY':
      return {
        ...state,
        sensitivity: Math.max(0, Math.min(100, action.sensitivity)),
      };

    case 'RESET':
      return INITIAL_STATE;

    default:
      return state;
  }
}
