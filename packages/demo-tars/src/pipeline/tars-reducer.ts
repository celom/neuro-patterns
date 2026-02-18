import type {
  TarsState,
  TarsAction,
} from '../domain/types';
import { PERSONALITY_DEFAULTS } from '../domain/types';

export const INITIAL_STATE: TarsState = {
  messages: [],
  phase: 'idle',
  streamingContent: '',
  stageStates: null,
  lastPreProcess: null,
  lastPostProcess: null,
  lastSystemPrompt: null,
  lastApiMessages: null,
  personality: { ...PERSONALITY_DEFAULTS },
  sessionStart: Date.now(),
  messageCount: 0,
  error: null,
  innerVoicePreReasoning: null,
  innerVoicePostReasoning: null,
  innerVoicePreLatencyMs: 0,
  innerVoicePostLatencyMs: 0,
};

export function tarsReducer(state: TarsState, action: TarsAction): TarsState {
  switch (action.type) {
    case 'USER_MESSAGE':
      return {
        ...state,
        messages: [...state.messages, action.message],
        phase: 'pre-processing',
        messageCount: state.messageCount + 1,
        error: null,
      };

    case 'INNER_VOICE_PRE_START':
      return { ...state, phase: 'inner-voice-pre' };

    case 'INNER_VOICE_PRE_COMPLETE':
      return {
        ...state,
        innerVoicePreReasoning: action.reasoning,
        innerVoicePreLatencyMs: action.latencyMs,
      };

    case 'PRE_PROCESSED':
      return {
        ...state,
        phase: 'streaming',
        lastPreProcess: action.result,
        stageStates: action.result.stageStates,
        streamingContent: '',
      };

    case 'API_MESSAGES_CAPTURED':
      return {
        ...state,
        lastSystemPrompt: action.systemPrompt,
        lastApiMessages: action.messages,
      };

    case 'TARS_RESPONSE_START':
      return {
        ...state,
        phase: 'streaming',
        streamingContent: '',
      };

    case 'TARS_RESPONSE_CHUNK':
      return {
        ...state,
        streamingContent: state.streamingContent + action.chunk,
      };

    case 'TARS_RESPONSE_COMPLETE':
      return {
        ...state,
        messages: [...state.messages, action.message],
        streamingContent: '',
      };

    case 'INNER_VOICE_POST_START':
      return { ...state, phase: 'inner-voice-post' };

    case 'INNER_VOICE_POST_COMPLETE':
      return {
        ...state,
        innerVoicePostReasoning: action.reasoning,
        innerVoicePostLatencyMs: action.latencyMs,
      };

    case 'POST_PROCESSED':
      return {
        ...state,
        phase: 'idle',
        lastPostProcess: action.result,
        stageStates: action.result.stageStates,
      };

    case 'SET_PERSONALITY':
      return {
        ...state,
        personality: {
          ...state.personality,
          [action.param]: Math.max(0, Math.min(100, action.value)),
        },
      };

    case 'RESTORE_SESSION':
      return {
        ...state,
        messages: action.messages,
        personality: action.personality,
        sessionStart: action.sessionStart,
        messageCount: action.messages.filter(m => m.role === 'user').length,
      };

    case 'ERROR':
      return {
        ...state,
        phase: 'idle',
        streamingContent: '',
        error: action.error,
      };

    case 'RESET':
      return {
        ...INITIAL_STATE,
        sessionStart: Date.now(),
      };

    default:
      return state;
  }
}
