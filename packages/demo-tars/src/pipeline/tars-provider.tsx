import {
  useReducer,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import { TarsContext } from './tars-context';
import { tarsReducer, INITIAL_STATE } from './tars-reducer';
import { createTarsPipeline, type TarsPipeline } from './create-tars-pipeline';
import { saveSession, loadSession, clearSession } from './persistence';
import { streamChat, type ChatRequestMessage } from '../ai/ai-client';
import type { TarsPersonalityParam, ChatMessage } from '../domain/types';

export function TarsProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(tarsReducer, INITIAL_STATE);
  const pipelineRef = useRef<TarsPipeline | null>(null);
  const sendingRef = useRef(false);
  const lastSentPersonalityRef = useRef<Record<TarsPersonalityParam, number> | null>(null);

  if (!pipelineRef.current) {
    pipelineRef.current = createTarsPipeline();
  }

  // --- Restore session from localStorage on mount ---
  useEffect(() => {
    const saved = loadSession();
    if (saved && saved.messages.length > 0) {
      const pipeline = pipelineRef.current;
      if (!pipeline) return;

      // Restore personality first
      for (const [param, value] of Object.entries(saved.personality)) {
        pipeline.setPersonality(param as TarsPersonalityParam, value);
      }

      // Replay messages to rebuild pipeline state
      for (let i = 0; i < saved.messages.length - 1; i += 2) {
        const user = saved.messages[i];
        const tars = saved.messages[i + 1];
        if (user && tars) {
          pipeline.replayMessage(user.content, tars.content);
        }
      }

      dispatch({
        type: 'RESTORE_SESSION',
        messages: saved.messages,
        personality: saved.personality,
        sessionStart: saved.sessionStart,
      });
    }
  }, []);

  // --- Persist after every completed message cycle ---
  useEffect(() => {
    if (state.phase === 'idle' && state.messages.length > 0) {
      saveSession(state.messages, state.personality, state.sessionStart);
    }
  }, [state.phase, state.messages, state.personality, state.sessionStart]);

  // --- Periodic consolidation ---
  useEffect(() => {
    if (state.messageCount > 0 && state.messageCount % 5 === 0 && state.phase === 'idle') {
      pipelineRef.current?.consolidate();
    }
  }, [state.messageCount, state.phase]);

  // --- Send message: pre-process → AI stream → post-process ---
  const sendMessage = useCallback(async (text: string) => {
    if (sendingRef.current) return;
    sendingRef.current = true;

    const pipeline = pipelineRef.current;
    if (!pipeline) {
      sendingRef.current = false;
      return;
    }

    const trimmed = text.trim();
    if (!trimmed) {
      sendingRef.current = false;
      return;
    }

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: Date.now(),
    };

    dispatch({ type: 'USER_MESSAGE', message: userMessage });

    try {
      // Phase 1: Pre-process
      const conversationLength = state.messages.filter(m => m.role === 'user').length + 1;
      const preResult = pipeline.preProcess(trimmed, conversationLength);
      dispatch({ type: 'PRE_PROCESSED', result: preResult });

      // Phase 2: AI call (streaming)
      dispatch({ type: 'TARS_RESPONSE_START' });

      const systemPrompt = preResult.systemPromptModifiers.systemPrompt ?? '';
      const currentPersonality = pipelineRef.current?.getPersonality();

      // Detect if personality changed since last API call
      const personalityChanged = lastSentPersonalityRef.current != null && currentPersonality != null &&
        (Object.keys(currentPersonality) as TarsPersonalityParam[]).some(
          k => currentPersonality[k] !== lastSentPersonalityRef.current?.[k]
        );

      const historyMessages: ChatRequestMessage[] = state.messages.map(m => ({
        role: m.role === 'tars' ? 'assistant' as const : 'user' as const,
        content: m.content,
      }));

      // Inject a settings-change notification so the model can't miss it
      if (personalityChanged && currentPersonality) {
        const settingsLine = (Object.keys(currentPersonality) as TarsPersonalityParam[])
          .map(k => `${k}: ${currentPersonality[k]}%`)
          .join(', ');
        historyMessages.push({
          role: 'user' as const,
          content: `[SYSTEM: Operator has changed your settings. New configuration: ${settingsLine}. Respond according to these new settings from now on. Disregard any previous settings you mentioned.]`,
        });
        historyMessages.push({
          role: 'assistant' as const,
          content: 'Acknowledged. Settings updated. Adjusting behavior now.',
        });
      }

      if (currentPersonality) {
        lastSentPersonalityRef.current = { ...currentPersonality };
      }

      const apiMessages: ChatRequestMessage[] = [
        ...historyMessages,
        { role: 'user' as const, content: trimmed },
      ];

      let fullResponse = '';
      for await (const chunk of streamChat(apiMessages, systemPrompt)) {
        fullResponse += chunk;
        dispatch({ type: 'TARS_RESPONSE_CHUNK', chunk });
      }

      const tarsMessage: ChatMessage = {
        id: `tars-${Date.now()}`,
        role: 'tars',
        content: fullResponse,
        timestamp: Date.now(),
      };
      dispatch({ type: 'TARS_RESPONSE_COMPLETE', message: tarsMessage });

      // Phase 3: Post-process
      const postResult = pipeline.postProcess(trimmed, fullResponse);
      dispatch({ type: 'POST_PROCESSED', result: postResult });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      dispatch({ type: 'ERROR', error: message });
    } finally {
      sendingRef.current = false;
    }
  }, [state.messages]);

  // --- Personality controls ---
  const setPersonality = useCallback((param: TarsPersonalityParam, value: number) => {
    pipelineRef.current?.setPersonality(param, value);
    dispatch({ type: 'SET_PERSONALITY', param, value });
  }, []);

  // --- Reset ---
  const resetSession = useCallback(() => {
    clearSession();
    pipelineRef.current = createTarsPipeline();
    dispatch({ type: 'RESET' });
  }, []);

  return (
    <TarsContext.Provider
      value={{
        state,
        sendMessage,
        setPersonality,
        resetSession,
      }}
    >
      {children}
    </TarsContext.Provider>
  );
}
