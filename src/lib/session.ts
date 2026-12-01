import { useSyncExternalStore } from 'react';
import { auth, ApiError, type Profile } from './api';

/**
 * Who is using the app:
 * - loading: asking the server
 * - guest: server reachable, not signed in; data stays in this browser
 * - user: signed in; records sync to the account when health consent is given
 * - unavailable: no server on this host (for example GitHub Pages); local only
 */
export type SessionState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'unavailable' }
  | { status: 'user'; user: Profile };

let state: SessionState = { status: 'loading' };
const listeners = new Set<() => void>();

export function setSession(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

export function getSession() {
  return state;
}

export function useSession() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export async function loadSession() {
  try {
    setSession({ status: 'user', user: await auth.me() });
  } catch (e) {
    setSession(e instanceof ApiError && e.status === 401 ? { status: 'guest' } : { status: 'unavailable' });
  }
}

/** Records go to the server only for a signed in user who allowed storing health data. */
export function syncsToAccount(s: SessionState = state): s is { status: 'user'; user: Profile } {
  return s.status === 'user' && s.user.consent_health_data;
}
