import type {
  InnerVoicePreRequest,
  InnerVoicePreResponse,
  InnerVoicePostRequest,
  InnerVoicePostResponse,
} from './inner-voice-types';

export async function getInnerVoicePreAnalysis(
  request: InnerVoicePreRequest
): Promise<InnerVoicePreResponse> {
  const response = await fetch('/api/inner-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phase: 'pre', ...request }),
  });

  if (!response.ok) {
    throw new Error(`Inner voice pre-analysis failed: ${response.status}`);
  }

  return response.json();
}

export async function getInnerVoicePostEvaluation(
  request: InnerVoicePostRequest
): Promise<InnerVoicePostResponse> {
  const response = await fetch('/api/inner-voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phase: 'post', ...request }),
  });

  if (!response.ok) {
    throw new Error(`Inner voice post-evaluation failed: ${response.status}`);
  }

  return response.json();
}
