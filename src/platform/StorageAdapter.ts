export interface StorageAdapter {
  getJSON<T>(key: string, fallback: T): T;
  setJSON<T>(key: string, value: T): void;
  saveBlobData(storeKey: string, dataUrl: string): Promise<void>;
  loadBlobData(storeKey: string): Promise<string | null>;
  deleteBlobData(storeKey: string): Promise<void>;
  listBlobKeys(): Promise<string[]>;
}

const DB_NAME = 'el_brujo_assets_db';
const DB_VERSION = 1;
const STORE_NAME = 'art_blobs';

function openAssetDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

class WebStorageAdapter implements StorageAdapter {
  getJSON<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  setJSON<T>(key: string, value: T): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore quota errors gracefully
    }
  }

  async saveBlobData(storeKey: string, dataUrl: string): Promise<void> {
    const db = await openAssetDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataUrl, storeKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async loadBlobData(storeKey: string): Promise<string | null> {
    const db = await openAssetDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(storeKey);
      req.onsuccess = () => resolve((req.result as string | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteBlobData(storeKey: string): Promise<void> {
    const db = await openAssetDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(storeKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async listBlobKeys(): Promise<string[]> {
    const db = await openAssetDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve((req.result as string[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  }
}

export const storageAdapter: StorageAdapter = new WebStorageAdapter();
