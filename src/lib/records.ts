import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Tone, UrineParamKey } from './urine';
import type { OvulationCategory } from './ovulation';
import type { ColourMatch } from './colour';
import type { Explanation, ImageQuality } from './api';
import { recordsApi } from './api';
import { getSession, syncsToAccount } from './session';
import { imageStore } from './imageStore';

export type Box = { x: number; y: number; w: number; h: number; label: string; confidence: number }; // normalised 0..1

export type UrineReading = {
  key: UrineParamKey;
  level: string;
  tone: Tone;
  source: 'camera' | 'manual';
  /** Object detection confidence, 0..1. How sure the model is it found the pad. Not medical accuracy. */
  confidence?: number;
  sampleHex?: string;
  /** How the colour was matched (CIELAB, CIEDE2000) and against which chart. */
  colour?: ColourMatch;
  /** Set when a person corrected the level the camera read. */
  corrected_from?: string;
};

type Base = {
  id: string;
  createdAt: string;
  method: 'camera' | 'manual';
  notes?: string;
  /** Data URL. Kept in memory and IndexedDB, never in localStorage. */
  image?: string;
};

export type UrineRecord = Base & {
  type: 'urine';
  model?: string;
  boxes?: Box[];
  readings: UrineReading[];
  quality?: ImageQuality;
  explanation?: Explanation;
};

export type OvulationRecord = Base & {
  type: 'ovulation';
  c?: number;
  t?: number;
  ratio?: number;
  category: OvulationCategory;
  marks?: { c: { x: number; y: number }; t: { x: number; y: number } };
  explanation?: Explanation;
};

export type LumenovaRecord = UrineRecord | OvulationRecord;

const KEY = 'lumenova.records.v2';
const LEGACY_KEY = 'lumenova.history.v1';
const MAX = 500;
const EVENT = 'lumenova:records';

/** Records in memory. Mirrors the account when signed in, otherwise this browser. */
let cache: LumenovaRecord[] | null = null;
let remote = false;

type SyncState = { error: string | null; pending: number };
let sync: SyncState = { error: null, pending: 0 };
const syncListeners = new Set<() => void>();
function setSync(next: Partial<SyncState>) {
  sync = { ...sync, ...next };
  syncListeners.forEach((l) => l());
}

function emit() {
  window.dispatchEvent(new Event(EVENT));
}

function sortRecords(list: LumenovaRecord[]) {
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------- this browser ---------- */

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
    return (JSON.parse(raw) as LegacyScan[]).map((s) => ({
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

export function readLocal(): LumenovaRecord[] {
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
  }
  // Older versions kept images inside localStorage; move them to IndexedDB.
  if (list.some((r) => r.image)) {
    list.forEach((r) => r.image && imageStore.put(r.id, r.image));
    writeLocal(list);
  }
  return sortRecords(list);
}

function writeLocal(list: LumenovaRecord[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX).map(({ image: _image, ...r }) => r)));
    return true;
  } catch {
    return false;
  }
}

/* ---------- public API ---------- */

function read(): LumenovaRecord[] {
  if (!cache) cache = remote ? [] : readLocal();
  return cache;
}

export function getRecords() {
  return read();
}

export function getRecord(id: string) {
  return read().find((r) => r.id === id);
}

async function push<T>(fn: () => Promise<T>) {
  setSync({ pending: sync.pending + 1 });
  try {
    await fn();
    setSync({ error: null });
  } catch {
    setSync({ error: 'Some changes could not be saved to your account. They are still shown here; try again later.' });
  } finally {
    setSync({ pending: sync.pending - 1 });
  }
}

function toServer(r: LumenovaRecord) {
  const s = getSession();
  const withImage = s.status === 'user' && s.user.consent_images;
  const { image, ...rest } = r;
  return withImage && image ? { ...rest, image } : rest;
}

/** Saves a record. Returns false only when nothing could be stored at all. */
export function saveRecord(record: LumenovaRecord): boolean {
  const list = sortRecords([record, ...read().filter((r) => r.id !== record.id)]).slice(0, MAX);
  cache = list;
  if (record.image) imageStore.put(record.id, record.image);
  let ok = true;
  if (remote) push(() => recordsApi.put(toServer(record)));
  else ok = writeLocal(list);
  emit();
  return ok;
}

export function updateRecord(id: string, patch: Partial<LumenovaRecord>) {
  const current = getRecord(id);
  if (!current) return false;
  return saveRecord({ ...current, ...patch } as LumenovaRecord);
}

export function deleteRecord(id: string) {
  cache = read().filter((r) => r.id !== id);
  imageStore.remove(id);
  if (remote) push(() => recordsApi.remove(id));
  else writeLocal(cache);
  emit();
}

export function clearRecords() {
  const ids = read().map((r) => r.id);
  cache = [];
  ids.forEach((id) => imageStore.remove(id));
  if (remote) push(() => recordsApi.removeAll());
  else {
    try {
      localStorage.removeItem(KEY);
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      /* ignore */
    }
  }
  emit();
}

/**
 * Switch between the account and this browser. Called when the session changes.
 * Signing in loads the account's records; signing out shows this browser's again.
 */
export async function setAccountRecords(on: boolean) {
  remote = on;
  if (!on) {
    cache = readLocal();
    emit();
    return;
  }
  try {
    const { records } = await recordsApi.list();
    cache = sortRecords(records as LumenovaRecord[]);
    setSync({ error: null });
  } catch {
    cache = [];
    setSync({ error: 'Your saved records could not be loaded from your account.' });
  }
  emit();
}

/** Records saved in this browser before signing in, which can be copied to the account. */
export function guestRecords() {
  return readLocal();
}

export async function uploadGuestRecords() {
  const local = readLocal();
  for (const r of local) {
    const image = await imageStore.get(r.id);
    await recordsApi.put(toServer({ ...r, image } as LumenovaRecord));
  }
  await setAccountRecords(true);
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

export function useRecords() {
  return useSyncExternalStore(subscribe, read, () => [] as LumenovaRecord[]);
}

export function useSyncStatus() {
  return useSyncExternalStore(
    (cb) => {
      syncListeners.add(cb);
      return () => syncListeners.delete(cb);
    },
    () => sync,
  );
}

/** The image for a record, from memory, the account, or this device's IndexedDB. */
export function useRecordImage(record: LumenovaRecord | undefined) {
  const [image, setImage] = useState<string | undefined>(record?.image);
  useEffect(() => {
    let live = true;
    if (!record) return setImage(undefined);
    if (record.image) return setImage(record.image);
    imageStore.get(record.id).then((v) => live && setImage(v));
    return () => {
      live = false;
    };
  }, [record?.id, record?.image]); // eslint-disable-line react-hooks/exhaustive-deps
  return image;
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

export { syncsToAccount };
