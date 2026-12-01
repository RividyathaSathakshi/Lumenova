/** Where the Netlify Functions live. Empty means same origin (Netlify). */
const BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');
export const DETECT_URL = `${BASE}/.netlify/functions/detect`;
export const ASK_URL = `${BASE}/.netlify/functions/ask`;

export class NotConnectedError extends Error {
  constructor() {
    super('This service is not connected on this site.');
  }
}

async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error('network');
  }
  // Static hosts (for example GitHub Pages) answer with an HTML page, not JSON.
  if (!(res.headers.get('content-type') ?? '').includes('application/json')) {
    throw new NotConnectedError();
  }
  const data = await res.json();
  if (!res.ok) {
    if (res.status === 503 && data?.code === 'not_configured') throw new NotConnectedError();
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export type Prediction = {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
  class: string;
};

export type DetectResponse = {
  model: string;
  result: { predictions: Prediction[]; image?: { width: number; height: number } };
};

export function detect(imageBase64: string, signal?: AbortSignal) {
  return postJson<DetectResponse>(DETECT_URL, { image: imageBase64 }, signal);
}

export type ChatMessage = { role: 'user' | 'model'; text: string };
export type Language = 'en' | 'kn' | 'hi';

export function ask(
  messages: ChatMessage[],
  language: Language,
  context?: string,
  signal?: AbortSignal,
) {
  return postJson<{ reply: string; model: string }>(ASK_URL, { messages, language, context }, signal);
}
