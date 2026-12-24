import type { OfflineQueuedOrder } from '@/types/pos';

const DB_NAME = 'cafyco_offline_db';
const DB_VERSION = 1;
const ORDERS_STORE = 'pending_orders';
const META_STORE = 'meta';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ORDERS_STORE)) {
        db.createObjectStore(ORDERS_STORE, { keyPath: 'client_order_id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineOrder(order: OfflineQueuedOrder): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ORDERS_STORE, 'readwrite');
    tx.objectStore(ORDERS_STORE).put(order);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingOfflineOrders(): Promise<OfflineQueuedOrder[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ORDERS_STORE, 'readonly');
    const req = tx.objectStore(ORDERS_STORE).getAll();
    req.onsuccess = () => resolve((req.result as OfflineQueuedOrder[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeOfflineOrder(clientOrderId: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ORDERS_STORE, 'readwrite');
    tx.objectStore(ORDERS_STORE).delete(clientOrderId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getNextLocalToken(tenantId: string): Promise<number> {
  const todayKey = `token_${tenantId}_${new Date().toISOString().slice(0, 10)}`;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(META_STORE, 'readwrite');
    const store = tx.objectStore(META_STORE);
    const getReq = store.get(todayKey);
    let nextToken = 101;
    getReq.onsuccess = () => {
      const current = (getReq.result?.value as number | undefined) ?? 100;
      nextToken = current + 1;
      store.put({ key: todayKey, value: nextToken });
    };
    getReq.onerror = () => reject(getReq.error);
    tx.oncomplete = () => resolve(nextToken);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}
