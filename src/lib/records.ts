import { useSyncExternalStore } from 'react';
import type { Tone, UrineParamKey } from './urine';
import type { OvulationCategory } from './ovulation';

export type Box = { x: number; y: number; w: number; h: number; label: string; confidence: number }; // normalised 0..1

export type UrineReading = {
  key: UrineParamKey;
  level: string;
  tone: Tone;
  source: 'camera' | 'manual';
  /** Object detection confidence, 0..1. How sure the model is it found the pad. Not medical accuracy. */
  confidence?: number;
  sampleHex?: string;
};

type Base = {
  id: string;
  createdAt: string;
  method: 'camera' | 'manual';
  notes?: string;
  image?: string;
};

export type UrineRecord = Base & {
  type: 'urine';
  model?: string;
  boxes?: Box[];
  readings: UrineReading[];
};

export type OvulationRecord = Base & {
  type: 'ovulation';
  c?: number;
  t?: number;
  ratio?: number;
  category: OvulationCategory;
  marks?: { c: { x: number; y: number }; t: { x: number; y: number } };
};

export type LumenovaRecord = UrineRecord | OvulationRecord;

const KEY = 'lumenova.records.v2';
const LEGACY_KEY = 'lumenova.history.v1';
const MAX = 200;
const EVENT = 'lumenova:records';

let cache: LumenovaRecord[] | null = null;

function safeGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

type LegacyScan = {
  id: string;
  createdAt: string;
  model?: string;
  thumbnail?: string;
  pads?: { kind: 'glucose' | 'ketone'; level: string; status: string; confidence: number; sampleHex?: string }[];
};

function migrateLegacy(): LumenovaRecord[] {
  const raw = safeGet(LEGACY_KEY);
  if (!raw) return [];
  try {
    const list = JSON.parse(raw) as LegacyScan[];
    return list.map((s) => ({
      id: s.id,
      type: 'urine',
      method: 'camera',
      createdAt: s.createdAt,
      model: s.model,
      image: s.thumbnail,
      readings: (s.pads ?? []).map((p) => ({
        key: p.kind,
        level: p.level,
        tone: p.status === 'Normal' ? 'normal' : p.status === 'Borderline' ? 'borderline' : 'flagged',
        source: 'camera' as const,
        confidence: p.confidence,
        sampleHex: p.sampleHex,
      })),
    }));
  } catch {
    return [];
  }
}

function read(): LumenovaRecord[] {
  if (cache) return cache;
  const raw = safeGet(KEY);
  let list: LumenovaRecord[] = [];
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      list = [];
    }
  } else {
    list = migrateLegacy();
    if (list.length) write(list);
  }
  cache = sortRecords(list);
  return cache;
}

function sortRecords(list: LumenovaRecord[]) {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** Returns false when the browser refused to store the data. */
function write(list: LumenovaRecord[]): boolean {
  const attempt = (l: LumenovaRecord[]) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(l));
      return true;
    } catch {
      return false;
    }
  };
  let ok = attempt(list);
  if (!ok) {
    // Storage full: drop images from older records, newest keep theirs.
    ok = attempt(list.map((r, i) => (i < 10 ? r : { ...r, image: undefined })));
  }
  if (!ok) ok = attempt(list.map((r) => ({ ...r, image: undefined })));
  cache = sortRecords(list);
  window.dispatchEvent(new Event(EVENT));
  return ok;
}

export function getRecords() {
  return read();
}

export function getRecord(id: string) {
  return read().find((r) => r.id === id);
}

export function saveRecord(record: LumenovaRecord) {
  const rest = read().filter((r) => r.id !== record.id);
  return write(sortRecords([record, ...rest]).slice(0, MAX));
}

export function updateRecord(id: string, patch: Partial<LumenovaRecord>) {
  const list = read().map((r) => (r.id === id ? ({ ...r, ...patch } as LumenovaRecord) : r));
  return write(list);
}

export function deleteRecord(id: string) {
  write(read().filter((r) => r.id !== id));
}

export function clearRecords() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
  cache = [];
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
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

export function useRecords() {
  return useSyncExternalStore(subscribe, read, () => [] as LumenovaRecord[]);
}

export function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2);
}

export function storageAvailable() {
  try {
    const k = '__lumenova_test__';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    return true;
  } catch {
    return false;
  }
}
