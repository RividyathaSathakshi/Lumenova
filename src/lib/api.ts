/**
 * Client for the Lumenova FastAPI backend (/api). All secrets stay on the server.
 * Requests send the session cookie and the X-Requested-With header the backend
 * requires for state changing calls.
 */
const BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

/** The site has no backend (for example a static host such as GitHub Pages). */
export class NotConnectedError extends ApiError {
  constructor() {
    super(0, 'not_connected', 'The Lumenova server is not connected on this site.');
  }
}

/** The browser could not reach the server at all. */
export class OfflineError extends ApiError {
  constructor() {
    super(0, 'offline', 'Could not reach the Lumenova server. Check your internet connection.');
  }
}

type Options = { method?: string; json?: unknown; form?: FormData; signal?: AbortSignal };

export async function request<T>(path: string, { method = 'GET', json, form, signal }: Options = {}): Promise<T> {
  const headers: Record<string, string> = { 'X-Requested-With': 'lumenova' };
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      credentials: 'include',
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new OfflineError();
  }
  if (res.status === 204) return undefined as T;
  if (!(res.headers.get('content-type') ?? '').includes('application/json')) throw new NotConnectedError();
  const data = await res.json();
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(res.status, err.code ?? 'error', err.message ?? `Request failed (${res.status})`, err.details);
  }
  return data as T;
}

/* ---------- health ---------- */

export type Health = {
  status: string;
  database: string;
  model: { id: string; project: string; version: string; configured: boolean };
  gemini: { configured: boolean; model: string };
  email: { configured: boolean };
};
export const getHealth = () => request<Health>('/health');

/* ---------- analysis ---------- */

export type NormBox = { x: number; y: number; w: number; h: number };
export type Detection = { label: string; confidence: number; box: NormBox };
export type ImageQuality = { width: number; height: number; brightness: number; sharpness: number; clipped_share: number; issues: string[] };

export type UrineDetection = {
  image_sha256: string;
  image: { width: number; height: number };
  quality: ImageQuality;
  model: { id: string; version: string; resolved?: string | null; inference_id?: string | null };
  detections: Detection[];
  pads: Partial<Record<'glucose' | 'ketone', Detection>>;
  supported_parameters: string[];
  unsupported_parameters: string[];
  status: 'ok' | 'no_pads';
};

export function analyseUrine(image: Blob, signal?: AbortSignal) {
  const form = new FormData();
  form.append('file', image, 'strip.jpg');
  return request<UrineDetection>('/analysis/urine', { method: 'POST', form, signal });
}

export type Language = 'en' | 'kn' | 'hi';

export type Measurement = { parameter: string; value: string; source: 'camera' | 'manual' | 'calculated'; status?: string };
export type Explanation = {
  summary: string;
  items: { parameter: string; explanation: string }[];
  next_steps: string[];
  uncertainty: string;
  model: string;
  source: 'gemini';
  checks: { dropped_unmeasured_items?: number; missing_items?: string[] };
};

export const explain = (body: {
  test_type: 'urine' | 'ovulation';
  measurements: Measurement[];
  quality?: ImageQuality | null;
  language?: Language;
}) => request<Explanation>('/analysis/explain', { method: 'POST', json: body });

/* ---------- chat ---------- */

export type ChatMessage = { role: 'user' | 'model'; text: string };

export const chat = (
  body: { messages: ChatMessage[]; language: Language; share_records: boolean; record_ids?: string[]; context?: string },
  signal?: AbortSignal,
) => request<{ reply: string; model: string }>('/chat', { method: 'POST', json: body, signal });

/* ---------- auth and profile ---------- */

export type Profile = {
  id: string;
  email: string;
  display_name: string;
  consent_health_data: boolean;
  consent_images: boolean;
  preferences: Record<string, unknown>;
  created_at: string;
};

export const auth = {
  me: () => request<Profile>('/auth/me'),
  session: () => request<{ user: Profile | null }>('/auth/session'),
  register: (b: { email: string; password: string; display_name?: string; consent_health_data: boolean }) =>
    request<Profile>('/auth/register', { method: 'POST', json: b }),
  login: (b: { email: string; password: string }) => request<Profile>('/auth/login', { method: 'POST', json: b }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  forgot: (email: string) => request<{ message: string }>('/auth/forgot', { method: 'POST', json: { email } }),
  reset: (token: string, password: string) => request<void>('/auth/reset', { method: 'POST', json: { token, password } }),
};

export const profileApi = {
  update: (b: Partial<Pick<Profile, 'display_name' | 'consent_health_data' | 'consent_images' | 'preferences'>>) =>
    request<Profile>('/profile', { method: 'PATCH', json: b }),
  exportAll: () => request<Record<string, unknown>>('/profile/export'),
  remove: () => request<void>('/profile', { method: 'DELETE' }),
};

/* ---------- records and journal ---------- */

export const recordsApi = {
  list: () => request<{ records: unknown[] }>('/records?include_images=true'),
  put: (r: { id: string }) => request<unknown>(`/records/${encodeURIComponent(r.id)}`, { method: 'PUT', json: r }),
  remove: (id: string) => request<void>(`/records/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  removeAll: () => request<void>('/records', { method: 'DELETE' }),
};

export const journalApi = {
  list: () => request<{ entries: unknown[] }>('/journal'),
  put: (e: { id: string }) => request<unknown>(`/journal/${encodeURIComponent(e.id)}`, { method: 'PUT', json: e }),
  remove: (id: string) => request<void>(`/journal/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  removeAll: () => request<void>('/journal', { method: 'DELETE' }),
};

/* ---------- comparison ---------- */

export type ComparisonReport = {
  notice: string;
  detection: null | { precision: number; recall: number; f1: number; tp: number; fp: number; fn: number; iou_threshold: number };
  gemini: { checked: boolean; consistent?: boolean; issues?: { type: string; [k: string]: unknown }[] };
  disagreements: { type: string; label?: string; parameter?: string; [k: string]: unknown }[];
};

export type Comparison = {
  id: string;
  createdAt: string;
  image_sha256: string;
  model: string;
  detections: unknown[];
  colour: unknown[];
  gemini: Explanation | null;
  reference: unknown[] | null;
  report: ComparisonReport;
};

export const comparisonsApi = {
  create: (b: unknown) => request<Comparison>('/comparisons', { method: 'POST', json: b }),
  list: () => request<{ comparisons: Comparison[] }>('/comparisons'),
};

/** Human friendly message for any thrown error. */
export function errorMessage(e: unknown) {
  if (e instanceof ApiError) return e.message;
  return 'Something went wrong. Please try again.';
}
