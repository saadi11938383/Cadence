const DB_NAME = 'cadence_custom_sounds_db';
const STORE_NAME = 'audio_blobs';
const DB_VERSION = 1;

const memoryCache = new Map<string, Blob>();

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open audio database.'));
  });
}

export async function saveCustomSoundBlob(id: string, blob: Blob): Promise<void> {
  memoryCache.set(id, blob);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save audio blob.'));
    });
  } catch {
    // Keeps in-memory fallback working even in restricted storage modes
  }
}

export async function getCustomSoundBlob(id: string): Promise<Blob | null> {
  const cached = memoryCache.get(id);
  if (cached) return cached;

  try {
    const db = await openDatabase();
    const blob = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error ?? new Error('Failed to read audio blob.'));
    });
    if (blob) {
      memoryCache.set(id, blob);
    }
    return blob;
  } catch {
    return null;
  }
}

export async function deleteCustomSoundBlob(id: string): Promise<void> {
  memoryCache.delete(id);
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete audio blob.'));
    });
  } catch {
    // Ignore deletion errors
  }
}

export function readAudioDuration(blob: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    const audio = new Audio();
    const cleanup = () => {
      URL.revokeObjectURL(url);
    };
    const timeout = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 3000);

    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration * 10) / 10 : null;
      cleanup();
      resolve(dur);
    };
    audio.onerror = () => {
      window.clearTimeout(timeout);
      cleanup();
      resolve(null);
    };
    audio.src = url;
  });
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
