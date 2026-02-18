import type { HalSimulationState, HalStageStates, PlotBeatId } from '../domain/types';
import { createInitialState } from '../simulation/simulation-engine';

export interface HalAppState {
  running: boolean;
  speed: 1 | 2 | 5;
  simulation: HalSimulationState;
  stageStates: HalStageStates | null;
  beatHistory: PlotBeatId[];
  consolidationCount: number;
}

export type HalAction =
  | {
      type: 'TICK';
      simulation: HalSimulationState;
      stageStates: HalStageStates;
    }
  | { type: 'BEAT_TRANSITION'; beatId: PlotBeatId }
  | { type: 'JUMP_TO_BEAT'; simulation: HalSimulationState; stageStates: HalStageStates }
  | { type: 'CONSOLIDATION_CYCLE' }
  | { type: 'TOGGLE_RUNNING' }
  | { type: 'SET_SPEED'; speed: 1 | 2 | 5 }
  | { type: 'RESET' };

export const INITIAL_STATE: HalAppState = {
  running: false,
  speed: 1,
  simulation: createInitialState(),
  stageStates: null,
  beatHistory: ['nominal-operations'],
  consolidationCount: 0,
};

export function halReducer(
  state: HalAppState,
  action: HalAction
): HalAppState {
  switch (action.type) {
    case 'TICK': {
      const newBeat = action.simulation.currentBeat;
      const history =
        state.simulation.currentBeat !== newBeat
          ? [...state.beatHistory, newBeat]
          : state.beatHistory;
      return {
        ...state,
        simulation: action.simulation,
        stageStates: action.stageStates,
        beatHistory: history,
      };
    }

    case 'BEAT_TRANSITION':
      return {
        ...state,
        beatHistory: [...state.beatHistory, action.beatId],
      };

    case 'JUMP_TO_BEAT':
      return {
        ...state,
        simulation: action.simulation,
        stageStates: action.stageStates,
        beatHistory: [action.simulation.currentBeat],
      };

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

    case 'RESET':
      return INITIAL_STATE;

    default:
      return state;
  }
}
