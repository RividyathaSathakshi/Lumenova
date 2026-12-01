/** Analysis images kept in IndexedDB on this device (not localStorage, which is small and synchronous). */
const DB = 'lumenova';
const STORE = 'images';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const imageStore = {
  get: (id: string) => tx<string | undefined>('readonly', (s) => s.get(id)).catch(() => undefined),
  put: (id: string, dataUrl: string) => tx('readwrite', (s) => s.put(dataUrl, id)).then(() => true).catch(() => false),
  remove: (id: string) => tx('readwrite', (s) => s.delete(id)).catch(() => undefined),
  clear: () => tx('readwrite', (s) => s.clear()).catch(() => undefined),
};
