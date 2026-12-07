import Dexie, { Table } from 'dexie';
import { FamilyDomainId } from '../types';

export interface KvRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export interface SyncQueueItem {
  id?: number;
  domainId: FamilyDomainId;
  payload: Record<string, unknown>;
  deletedShoppingIds?: string[];
  status: 'pending' | 'syncing' | 'failed';
  retryCount: number;
  createdAt: number;
  updatedAt: number;
  lastError?: string;
}

class FamilyNotebookDatabase extends Dexie {
  kvStore!: Table<KvRecord, string>;
  syncQueue!: Table<SyncQueueItem, number>;

  constructor() {
    super('FamilyNotebookDB');
    this.version(1).stores({
      kvStore: '&key, updatedAt',
      syncQueue: '++id, domainId, status, createdAt'
    });
  }
}

export const familyDb = new FamilyNotebookDatabase();

const MIGRATION_FLAG_KEY = '__migratedFromLocalStorageV1';

/**
 * In-memory cache hydrated from IndexedDB on boot for instant 0ms synchronous reads,
 * while persisting asynchronously to IndexedDB (unlimited quota compared to 5MB localStorage).
 */
const memoryCache = new Map<string, unknown>();
let dbInitialized = false;

export async function initFamilyDb(): Promise<void> {
  if (dbInitialized) return;
  dbInitialized = true;

  try {
    const allRows = await familyDb.kvStore.toArray();
    for (const row of allRows) {
      memoryCache.set(row.key, row.value);
    }

    const migrated = memoryCache.get(MIGRATION_FLAG_KEY);
    if (!migrated && typeof localStorage !== 'undefined') {
      const toMigrate: KvRecord[] = [];
      const now = Date.now();
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('familyNotebook')) continue;
        if (memoryCache.has(k)) continue;
        const raw = localStorage.getItem(k);
        if (raw === null) continue;
        let parsed: unknown = raw;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = raw;
        }
        memoryCache.set(k, parsed);
        toMigrate.push({ key: k, value: parsed, updatedAt: now });
      }
      toMigrate.push({ key: MIGRATION_FLAG_KEY, value: true, updatedAt: now });
      memoryCache.set(MIGRATION_FLAG_KEY, true);
      if (toMigrate.length > 0) {
        await familyDb.kvStore.bulkPut(toMigrate);
      }
    }
  } catch (err) {
    console.warn('IndexedDB init/migration warning:', err);
  }
}

export function getCachedValue<T>(key: string): T | undefined {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) as T;
  }
  return undefined;
}

export function setCachedAndPersist<T>(key: string, value: T): void {
  memoryCache.set(key, value);
  void familyDb.kvStore
    .put({ key, value, updatedAt: Date.now() })
    .catch((err) => console.warn('IndexedDB write failed:', err));
}

export async function enqueueSyncOperation(
  domainId: FamilyDomainId,
  payload: Record<string, unknown>,
  deletedShoppingIds?: string[]
): Promise<number> {
  const now = Date.now();
  // Coalesce pending queue items for the same domain so we only upload the latest snapshot in order
  const existingPending = await familyDb.syncQueue
    .where('domainId')
    .equals(domainId)
    .filter((item) => item.status === 'pending' || item.status === 'failed')
    .toArray();

  if (existingPending.length > 0) {
    const keep = existingPending[0];
    const mergedDeleted = new Set<string>(keep.deletedShoppingIds || []);
    (deletedShoppingIds || []).forEach((id) => mergedDeleted.add(id));

    if (existingPending.length > 1) {
      const extraIds = existingPending
        .slice(1)
        .map((i) => i.id)
        .filter((id): id is number => typeof id === 'number');
      if (extraIds.length > 0) {
        await familyDb.syncQueue.bulkDelete(extraIds);
      }
    }

    if (typeof keep.id === 'number') {
      await familyDb.syncQueue.update(keep.id, {
        payload,
        deletedShoppingIds: mergedDeleted.size > 0 ? Array.from(mergedDeleted) : undefined,
        status: 'pending',
        updatedAt: now
      });
      return keep.id;
    }
  }

  return familyDb.syncQueue.add({
    domainId,
    payload,
    deletedShoppingIds:
      deletedShoppingIds && deletedShoppingIds.length > 0 ? deletedShoppingIds : undefined,
    status: 'pending',
    retryCount: 0,
    createdAt: now,
    updatedAt: now
  });
}

export async function getPendingSyncItems(): Promise<SyncQueueItem[]> {
  const items = await familyDb.syncQueue
    .filter((item) => item.status === 'pending' || item.status === 'failed')
    .toArray();
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function getPendingSyncCount(): Promise<number> {
  return familyDb.syncQueue
    .filter((item) => item.status === 'pending' || item.status === 'failed')
    .count();
}

export async function removeSyncItem(id: number): Promise<void> {
  await familyDb.syncQueue.delete(id);
}

/**
 * Deletes the queued item only if it was not updated while in-flight.
 * Returns true if deleted, false if a newer edit overwrote it.
 */
export async function removeSyncItemIfUnchanged(
  id: number,
  expectedUpdatedAt: number
): Promise<boolean> {
  const current = await familyDb.syncQueue.get(id);
  if (!current) return true;
  if (current.updatedAt > expectedUpdatedAt) {
    return false;
  }
  await familyDb.syncQueue.delete(id);
  return true;
}

export async function markSyncItemFailed(id: number, errorMessage: string): Promise<void> {
  const existing = await familyDb.syncQueue.get(id);
  await familyDb.syncQueue.update(id, {
    status: 'failed',
    retryCount: (existing?.retryCount || 0) + 1,
    updatedAt: Date.now(),
    lastError: errorMessage.slice(0, 200)
  });
}
