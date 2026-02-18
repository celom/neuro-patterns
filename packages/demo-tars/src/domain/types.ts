// ---------------------------------------------------------------------------
// Chat Messages
// ---------------------------------------------------------------------------

export interface ChatMessage {
  id: string;
  role: 'user' | 'tars';
  content: string;
  timestamp: number;
}

// ---------------------------------------------------------------------------
// TARS Response Strategy Demons
// ---------------------------------------------------------------------------

export type TarsDemonId =
  | 'direct-answer'
  | 'humor-deflect'
  | 'clarify-question'
  | 'reference-prior'
  | 'challenge-premise';

export const TARS_DEMON_IDS: TarsDemonId[] = [
  'direct-answer',
  'humor-deflect',
  'clarify-question',
  'reference-prior',
  'challenge-premise',
];

export const DEMON_LABELS: Record<TarsDemonId, string> = {
  'direct-answer': 'Direct',
  'humor-deflect': 'Humor',
  'clarify-question': 'Clarify',
  'reference-prior': 'Recall',
  'challenge-premise': 'Challenge',
};

export const DEMON_COLORS: Record<TarsDemonId, string> = {
  'direct-answer': 'oklch(0.75 0.12 60)',
  'humor-deflect': 'oklch(0.65 0.18 280)',
  'clarify-question': 'oklch(0.70 0.15 200)',
  'reference-prior': 'oklch(0.65 0.20 145)',
  'challenge-premise': 'oklch(0.55 0.25 25)',
};

// ---------------------------------------------------------------------------
// TARS Personality Parameters (mapped to dial channels)
// ---------------------------------------------------------------------------

export type TarsPersonalityParam =
  | 'humor'
  | 'alertness'
  | 'adaptability'
  | 'patience';

export const PERSONALITY_DEFAULTS: Record<TarsPersonalityParam, number> = {
  humor: 75,
  alertness: 50,
  adaptability: 60,
  patience: 80,
};

export const PERSONALITY_TO_CHANNEL: Record<TarsPersonalityParam, string> = {
  humor: 'dopamine',
  alertness: 'norepinephrine',
  adaptability: 'acetylcholine',
  patience: 'serotonin',
};

// ---------------------------------------------------------------------------
// Cognitive Input (fed to demons during pre-process)
// ---------------------------------------------------------------------------

export interface TarsCognitiveInput {
  topicScore: number;       // 0-100: classified topic relevance
  sentimentScore: number;   // -100 to 100: emotional valence
  complexityScore: number;  // 0-100: message complexity/nuance
  disagreement: number;     // 0-1: repertoire member disagreement
  humorLevel: number;       // 0-100: current humor dial
  conversationLength: number; // message count so far
}

// ---------------------------------------------------------------------------
// Pre-Process Result (output of sync pipeline before AI call)
// ---------------------------------------------------------------------------

export interface PreProcessResult {
  strategy: TarsDemonId;
  strategyStrength: number;
  allBids: Array<{ demonId: TarsDemonId; label: string; strength: number; output: number }>;
  repertoireScore: { topic: number; sentiment: number; complexity: number; disagreement: number };
  prediction: { expected: number };
  userModel: { belief: number; desire: number; stance: 'physical' | 'design' | 'intentional' };
  systemPromptModifiers: Record<string, string>;
  stageStates: TarsStageStates;
}

// ---------------------------------------------------------------------------
// Post-Process Result (output of sync pipeline after AI response)
// ---------------------------------------------------------------------------

export interface PostProcessResult {
  predictionError: number;
  divergence: number;
  counterfactuals: Array<{ description: string; contrastiveValue: number }>;
  narrativeSummary: string;
  narrativeCoherence: number;
  stageStates: TarsStageStates;
}

// ---------------------------------------------------------------------------
// Pipeline Stage Snapshots (for UI visualization)
// ---------------------------------------------------------------------------

export interface TarsStageStates {
  repertoire: {
    members: Array<{ id: string; reading: number; weight: number }>;
    aggregateReading: number;
    disagreement: number;
  };
  pandemonium: {
    bids: Array<{
      demonId: TarsDemonId;
      label: string;
      strength: number;
      output: number;
    }>;
    winnerId: TarsDemonId | null;
    winnerOutput: number;
  };
  workspace: {
    currentFocus: string | null;
    focusSalience: number;
    subscriberCount: number;
  };
  memory: {
    bufferSize: number;
    bufferCapacity: number;
    recentEvents: number[];
    lastReplaySize: number;
  };
  predictor: {
    predicted: number;
    actual: number;
    error: number;
    bias: number;
  };
  observer: {
    selfReportValue: number;
    observationValue: number;
    divergenceScore: number;
    modulationCount: number;
  };
  dial: {
    channels: Record<
      string,
      { tonic: number; phasic: number; effective: number }
    >;
  };
  narrative: {
    summary: string;
    coherence: number;
    episodeCount: number;
  };
  counterfactual: {
    scenarios: Array<{
      description: string;
      contrastiveValue: number;
    }>;
  };
  stance: {
    userModel: { belief: number; desire: number; confidence: number };
    currentStance: 'physical' | 'design' | 'intentional';
  };
}

// ---------------------------------------------------------------------------
// Reducer State
// ---------------------------------------------------------------------------

export type TarsPhase = 'idle' | 'inner-voice-pre' | 'pre-processing' | 'streaming' | 'inner-voice-post' | 'post-processing';

export interface TarsState {
  messages: ChatMessage[];
  phase: TarsPhase;
  streamingContent: string;
  stageStates: TarsStageStates | null;
  lastPreProcess: PreProcessResult | null;
  lastPostProcess: PostProcessResult | null;
  lastSystemPrompt: string | null;
  lastApiMessages: Array<{ role: 'user' | 'assistant'; content: string }> | null;
  personality: Record<TarsPersonalityParam, number>;
  sessionStart: number;
  messageCount: number;
  error: string | null;
  innerVoicePreReasoning: string | null;
  innerVoicePostReasoning: string | null;
  innerVoicePreLatencyMs: number;
  innerVoicePostLatencyMs: number;
}

// ---------------------------------------------------------------------------
// Reducer Actions
// ---------------------------------------------------------------------------

export type TarsAction =
  | { type: 'USER_MESSAGE'; message: ChatMessage }
  | { type: 'INNER_VOICE_PRE_START' }
  | { type: 'INNER_VOICE_PRE_COMPLETE'; reasoning: string; latencyMs: number }
  | { type: 'PRE_PROCESSED'; result: PreProcessResult }
  | { type: 'API_MESSAGES_CAPTURED'; systemPrompt: string; messages: Array<{ role: 'user' | 'assistant'; content: string }> }
  | { type: 'TARS_RESPONSE_START' }
  | { type: 'TARS_RESPONSE_CHUNK'; chunk: string }
  | { type: 'TARS_RESPONSE_COMPLETE'; message: ChatMessage }
  | { type: 'INNER_VOICE_POST_START' }
  | { type: 'INNER_VOICE_POST_COMPLETE'; reasoning: string; latencyMs: number }
  | { type: 'POST_PROCESSED'; result: PostProcessResult }
  | { type: 'SET_PERSONALITY'; param: TarsPersonalityParam; value: number }
  | { type: 'RESTORE_SESSION'; messages: ChatMessage[]; personality: Record<TarsPersonalityParam, number>; sessionStart: number }
  | { type: 'ERROR'; error: string }
  | { type: 'RESET' };

// ---------------------------------------------------------------------------
// Persisted Session Shape
// ---------------------------------------------------------------------------

export interface PersistedSession {
  messages: ChatMessage[];
  personality: Record<TarsPersonalityParam, number>;
  sessionStart: number;
  version: 1;
}
