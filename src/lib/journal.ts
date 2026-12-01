import { useSyncExternalStore } from 'react';
import { newId } from './records';
import { journalApi } from './api';

/** A calendar day in local time, formatted YYYY-MM-DD. */
export type Day = string;

export type Flow = 'spotting' | 'light' | 'medium' | 'heavy';

export type JournalEntry =
  | (Base & { kind: 'period'; flow: Flow })
  | (Base & { kind: 'symptom'; symptoms: string[] })
  | (Base & { kind: 'sleep'; hours: number; quality: number })
  | (Base & { kind: 'hydration'; glasses: number })
  | (Base & { kind: 'mood'; mood: number; stress: number; energy?: number })
  | (Base & { kind: 'activity'; minutes: number; activity: string })
  | (Base & { kind: 'note'; text: string });

type Base = { id: string; date: Day; createdAt: string; note?: string };
export type EntryKind = JournalEntry['kind'];
/** An entry before it is saved. Distributes over the union so each kind keeps its fields. */
export type EntryInput = JournalEntry extends infer E
  ? E extends JournalEntry
    ? Omit<E, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
    : never
  : never;

export const SYMPTOMS = [
  'Cramps',
  'Headache',
  'Tiredness',
  'Bloating',
  'Breast tenderness',
  'Acne',
  'Nausea',
  'Back pain',
  'Burning when urinating',
  'Needing to urinate often',
  'Very thirsty',
  'Dizziness',
];

export const KIND_LABEL: Record<EntryKind, string> = {
  period: 'Period',
  symptom: 'Symptoms',
  sleep: 'Sleep',
  hydration: 'Hydration',
  mood: 'Mood, stress & energy',
  activity: 'Activity',
  note: 'Note',
};

const KEY = 'lumenova.journal.v1';
const EVENT = 'lumenova:journal';
let cache: JournalEntry[] | null = null;
/** When true, entries live in the signed in account instead of this browser. */
let remote = false;
let syncError: string | null = null;

function sortEntries(list: JournalEntry[]) {
  return [...list].sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
}

function readLocal(): JournalEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function read(): JournalEntry[] {
  if (cache) return cache;
  if (remote) return (cache = []);
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    cache = Array.isArray(parsed) ? parsed : [];
  } catch {
    cache = [];
  }
  return cache!;
}

function write(list: JournalEntry[]) {
  const sorted = sortEntries(list);
  let ok = true;
  if (!remote) {
    try {
      localStorage.setItem(KEY, JSON.stringify(sorted));
    } catch {
      ok = false;
    }
  }
  cache = sorted;
  window.dispatchEvent(new Event(EVENT));
  return ok;
}

export function getEntries() {
  return read();
}

export function saveEntry(entry: EntryInput) {
  const full = { ...entry, id: entry.id ?? newId(), createdAt: entry.createdAt ?? new Date().toISOString() } as JournalEntry;
  if (remote) journalApi.put(full).then(ok, fail);
  return write([full, ...read().filter((e) => e.id !== full.id)]);
}

export function deleteEntry(id: string) {
  if (remote) journalApi.remove(id).then(ok, fail);
  write(read().filter((e) => e.id !== id));
}

export function clearJournal() {
  if (remote) journalApi.removeAll().then(ok, fail);
  else {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
  cache = [];
  window.dispatchEvent(new Event(EVENT));
}

const ok = () => {
  syncError = null;
};
const fail = () => {
  syncError = 'Some journal changes could not be saved to your account.';
  window.dispatchEvent(new Event(EVENT));
};

export function journalSyncError() {
  return syncError;
}

/** Switch between the signed in account and this browser. */
export async function setAccountJournal(on: boolean) {
  remote = on;
  if (!on) {
    cache = sortEntries(readLocal());
  } else {
    try {
      cache = sortEntries((await journalApi.list()).entries as JournalEntry[]);
      syncError = null;
    } catch {
      cache = [];
      syncError = 'Your journal could not be loaded from your account.';
    }
  }
  window.dispatchEvent(new Event(EVENT));
}

export function guestEntries() {
  return readLocal();
}

export async function uploadGuestEntries() {
  const local = readLocal();
  for (const e of local) await journalApi.put(e);
  await setAccountJournal(true);
  return local.length;
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (!remote && e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', onStorage);
  };
}

export function useJournal() {
  return useSyncExternalStore(subscribe, read, () => [] as JournalEntry[]);
}

/* Date helpers (local time) */

export function toDay(d: Date): Day {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function fromDay(day: Day) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(day: Day, n: number): Day {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
}

export function daysBetween(a: Day, b: Day) {
  return Math.round((fromDay(b).getTime() - fromDay(a).getTime()) / 86_400_000);
}

export function today(): Day {
  return toDay(new Date());
}

export function entrySummary(e: JournalEntry) {
  switch (e.kind) {
    case 'period':
      return `${e.flow[0].toUpperCase()}${e.flow.slice(1)} flow`;
    case 'symptom':
      return e.symptoms.join(', ') || 'Symptoms';
    case 'sleep':
      return `${e.hours} h sleep · quality ${e.quality}/5`;
    case 'hydration':
      return `${e.glasses} glass${e.glasses === 1 ? '' : 'es'} of water`;
    case 'mood':
      return `Mood ${e.mood}/5 · stress ${e.stress}/5${e.energy ? ` · energy ${e.energy}/5` : ''}`;
    case 'activity':
      return `${e.minutes} min ${e.activity.toLowerCase()}`;
    case 'note':
      return e.text;
  }
}
