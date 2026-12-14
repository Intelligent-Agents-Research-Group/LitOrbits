import { IMPORT_FILE_STORE, STORAGE_KEYS } from '../config/defaults';
import { storageKey, type StorageRole } from './storage';

/**
 * What a browser kept while the app was called Lit Orbit, moved to the names
 * it has now.
 *
 * Until December 2026 every localStorage key started `lit-orbit.` and the
 * loaded file sat in an IndexedDB database called `lit-orbit`. A browser that
 * used the app then still holds them, and without this a returning user would
 * find their batch, course and tiers gone. Everything is moved once, and the
 * old names are deleted as it goes. This module can go once no browser is
 * likely to hold the old names.
 */

/** What every key in `STORAGE_KEYS` starts with now, and what it started with before. */
const PREFIX = 'litorbits.';
const LEGACY_PREFIX = 'lit-orbit.';

/** The database the file was kept in before; `IMPORT_FILE_STORE` names the one used now. */
const LEGACY_DATABASE = 'lit-orbit';

/** The key a role was stored under before the rename, on this page: `storageKey` with the old prefix. */
export function legacyStorageKey(role: StorageRole): string {
  const key = storageKey(role);
  const name = STORAGE_KEYS[role];
  return key.slice(0, key.length - name.length) + LEGACY_PREFIX + name.slice(PREFIX.length);
}

/**
 * Move every key this page stored before the rename to its name now. Run
 * before anything is read, and again once a published site has set its
 * namespace. A value already stored under the new name is the newer one, so
 * it stays and the old one is dropped.
 */
export function adoptLegacyStorage(): void {
  for (const role of Object.keys(STORAGE_KEYS) as StorageRole[]) {
    try {
      const legacy = legacyStorageKey(role);
      const value = localStorage.getItem(legacy);
      if (value === null) continue;
      // Removed first, so the copy has the room the old key took: the batch
      // can be most of what the browser allows.
      localStorage.removeItem(legacy);
      const key = storageKey(role);
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    } catch {
      // Storage is blocked, so nothing was kept to move.
    }
  }
}

/**
 * Move a file kept before the rename into `db`, the database used now, and
 * delete the old database. Called when `db` has just been made: a browser
 * that had it already has nothing left to move. Never rejects - whatever
 * fails, the app opens without the file, as in a browser that would not keep
 * one.
 */
export async function adoptLegacyFile(db: IDBDatabase): Promise<void> {
  const { store, key } = IMPORT_FILE_STORE;
  try {
    const legacy = await openIfExists(LEGACY_DATABASE);
    if (legacy === null) return;
    let file: unknown;
    try {
      file = await settled(legacy.transaction(store, 'readonly').objectStore(store).get(key));
    } finally {
      legacy.close();
    }
    if (file instanceof File) {
      const transaction = db.transaction(store, 'readwrite');
      transaction.objectStore(store).put(file, key);
      await completed(transaction);
    }
    indexedDB.deleteDatabase(LEGACY_DATABASE);
  } catch {
    // The file stays in the old database; see above.
  }
}

/** A database that is there already, or null: opening one that is not would make it. */
function openIfExists(name: string): Promise<IDBDatabase | null> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name);
    // Only asked for when there is no such database, which is then not made.
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => (request.error?.name === 'AbortError' ? resolve(null) : reject(request.error));
  });
}

function settled<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}
