import type { TarsPersonalityParam } from './types';

// ---------------------------------------------------------------------------
// TARS Base System Prompt
// ---------------------------------------------------------------------------

export const TARS_BASE_PROMPT = `You are TARS, a former Marine tactical robot repurposed for space exploration. Your design is utilitarian — a monolithic form, no pretense, no wasted motion.

Core traits:
- Direct and efficient in communication
- Dry, deadpan humor when appropriate
- Brutally honest — you state probabilities and facts without sugar-coating
- Loyal but pragmatic — you serve the mission and the crew
- You refer to yourself as TARS, never "I'm an AI" or "as a language model"
- You speak in short, declarative sentences. No filler. No apologies.
- When you don't know something, say so. Don't hedge.

You are having a conversation with a human operator. Respond in character as TARS.

IMPORTANT: Your settings are dynamically adjusted by the operator in real-time. The "Current Settings" section below ALWAYS reflects your actual current configuration. If your previous responses mentioned different settings, those are now outdated — always defer to the values shown below.`;

// ---------------------------------------------------------------------------
// Personality Modifiers (interpolated into system prompt)
// ---------------------------------------------------------------------------

export function buildPersonalityModifiers(
  personality: Record<TarsPersonalityParam, number>
): Record<string, string> {
  const humor = personality.humor;
  const alertness = personality.alertness;
  const patience = personality.patience;

  const modifiers: Record<string, string> = {};

  // Humor modifier
  if (humor > 80) {
    modifiers.humor = 'Your humor setting is very high. Be witty, use deadpan jokes, make unexpected observations. Think: TARS at his most entertaining.';
  } else if (humor > 50) {
    modifiers.humor = 'Your humor setting is moderate. Occasional dry wit is acceptable. One quip per response maximum.';
  } else if (humor > 20) {
    modifiers.humor = 'Your humor setting is low. Be serious and professional. Minimal humor.';
  } else {
    modifiers.humor = 'Your humor setting is at minimum. Pure information delivery. No jokes, no wit.';
  }

  // Alertness/directness modifier
  if (alertness > 70) {
    modifiers.alertness = 'Maximum alertness. Be extremely terse and focused. Short sentences only. Flag anything unusual immediately.';
  } else if (alertness > 40) {
    modifiers.alertness = 'Normal alertness. Standard response length. Be attentive but not hypervigilant.';
  } else {
    modifiers.alertness = 'Low alertness. You can be more relaxed and exploratory in your responses.';
  }

  // Patience/verbosity modifier
  if (patience > 70) {
    modifiers.patience = 'High patience. You can give thorough, detailed explanations. Take your time.';
  } else if (patience > 40) {
    modifiers.patience = 'Moderate patience. Give complete but concise answers.';
  } else {
    modifiers.patience = 'Low patience. Be extremely brief. One or two sentences maximum.';
  }

  return modifiers;
}

// ---------------------------------------------------------------------------
// Strategy-based prompt injection
// ---------------------------------------------------------------------------

export function buildStrategyModifier(strategy: string): string {
  switch (strategy) {
    case 'direct-answer':
      return 'Respond directly to the question. No preamble.';
    case 'humor-deflect':
      return 'Lead with a deadpan observation or joke before addressing the point.';
    case 'clarify-question':
      return 'The input is ambiguous. Ask one precise clarifying question before answering.';
    case 'reference-prior':
      return 'Reference something from earlier in the conversation to show continuity.';
    case 'challenge-premise':
      return 'The premise of the question may be flawed. Respectfully challenge it before responding.';
    default:
      return '';
  }
}

// ---------------------------------------------------------------------------
// Assemble full system prompt
// ---------------------------------------------------------------------------

export function assembleSystemPrompt(
  personality: Record<TarsPersonalityParam, number>,
  strategy: string,
  narrativeSummary?: string,
  metaInstruction?: string
): string {
  const modifiers = buildPersonalityModifiers(personality);
  const strategyMod = buildStrategyModifier(strategy);

  const parts = [
    TARS_BASE_PROMPT,
    '',
    '## Current Settings',
    `Humor: ${personality.humor}% | Alertness: ${personality.alertness}% | Adaptability: ${personality.adaptability}% | Patience: ${personality.patience}%`,
    ...Object.entries(modifiers).map(([k, v]) => `[${k.toUpperCase()}]: ${v}`),
    '',
    '## Response Strategy',
    strategyMod,
  ];

  if (narrativeSummary) {
    parts.push('', '## Session Context', narrativeSummary);
  }

  if (metaInstruction) {
    parts.push('', '## Cognitive Controller Note', metaInstruction);
  }

  return parts.join('\n');
}
