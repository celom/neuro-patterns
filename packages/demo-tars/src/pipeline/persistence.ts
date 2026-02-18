import type { PersistedSession, ChatMessage, TarsPersonalityParam } from '../domain/types';
import { PERSONALITY_DEFAULTS } from '../domain/types';

const STORAGE_KEY = 'tars-session';

export function saveSession(
  messages: ChatMessage[],
  personality: Record<TarsPersonalityParam, number>,
  sessionStart: number
): void {
  const session: PersistedSession = {
    messages,
    personality,
    sessionStart,
    version: 1,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // localStorage full or unavailable — silently fail
  }
}

export function loadSession(): PersistedSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed.version !== 1) return null;
    if (!Array.isArray(parsed.messages)) return null;
    return parsed as PersistedSession;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // silently fail
  }
}

export function getDefaultSession(): PersistedSession {
  return {
    messages: [],
    personality: { ...PERSONALITY_DEFAULTS },
    sessionStart: Date.now(),
    version: 1,
  };
}
