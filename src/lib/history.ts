import type { Level, PadKind, Status } from './colour';

export type PadResult = {
  kind: PadKind;
  level: Level;
  status: Status;
  meaning: string;
  confidence: number; // 0..1
  sampleHex: string;
  swatchHex: string;
};

export type ScanRecord = {
  id: string;
  createdAt: string;
  model: string;
  thumbnail?: string;
  pads: PadResult[];
};

const KEY = 'lumenova.history.v1';
const MAX = 60;

export function loadHistory(): ScanRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list = raw ? (JSON.parse(raw) as ScanRecord[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function write(list: ScanRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

export function saveScan(record: ScanRecord) {
  const list = [record, ...loadHistory()].slice(0, MAX);
  if (write(list)) return true;
  // Storage full: retry without thumbnails on older entries.
  return write(list.map((r, i) => (i === 0 ? r : { ...r, thumbnail: undefined })));
}

export function deleteScan(id: string) {
  write(loadHistory().filter((r) => r.id !== id));
}

export function clearHistory() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function newId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : String(Date.now()) + Math.random().toString(16).slice(2);
}
