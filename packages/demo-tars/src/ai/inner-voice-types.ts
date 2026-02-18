import type { TarsDemonId, TarsPersonalityParam } from '../domain/types';

// ---------------------------------------------------------------------------
// Inner Voice: Pre-Analysis (runs before preProcess)
// ---------------------------------------------------------------------------

export interface InnerVoicePreRequest {
  userMessage: string;
  conversationLength: number;
  recentMessages: Array<{ role: string; content: string }>;
  currentPersonality: Record<TarsPersonalityParam, number>;
  currentDialState: Record<string, { tonic: number; effective: number }>;
  narrativeSummary: string;
}

export interface InnerVoicePreResponse {
  analysis: {
    topic: number;      // 0-100
    sentiment: number;  // -100 to 100
    complexity: number; // 0-100
  };
  adjustments: {
    personalityTargets?: Partial<Record<TarsPersonalityParam, number>>;
    demonMultipliers?: Partial<Record<TarsDemonId, number>>;
    dialDrives?: Array<{ channel: string; magnitude: number }>;
    metaInstruction?: string;
  };
  reasoning: string;
}

// ---------------------------------------------------------------------------
// Inner Voice: Post-Evaluation (runs before postProcess)
// ---------------------------------------------------------------------------

export interface InnerVoicePostRequest {
  userMessage: string;
  tarsResponse: string;
  strategy: string;
  preReasoning: string;
  currentDialState: Record<string, { tonic: number; effective: number }>;
}

export interface InnerVoicePostResponse {
  responseQuality: number;       // 0-100
  estimatedConfidence: number;   // 0-100
  narrativeCoherence: number;    // 0-1
  adjustments: {
    personalityTargets?: Partial<Record<TarsPersonalityParam, number>>;
    dialDrives?: Array<{ channel: string; magnitude: number }>;
  };
  reasoning: string;
}
