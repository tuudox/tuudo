import { validateTrainingPlan, type TrainingPlan } from './workout-plan';

export type CachedTraining = { state: TrainingPlan; base: string | null; dirty: boolean; revision?: string };
export const demoKey = 'tuudo.demo.training-plan.v1';
const key = (userId: string) => `tuudo.training.offline.v1.${userId}`;
const databaseUsers = new Set<string>();
const operations = new Map<string, Promise<unknown>>();

export function withTrainingCacheLock<T>(userId: string, operation: () => Promise<T>) {
  const task = (operations.get(userId) ?? Promise.resolve()).catch(() => {}).then(operation);
  operations.set(userId, task);
  const release = () => { if (operations.get(userId) === task) operations.delete(userId); };
  void task.then(release, release);
  return task;
}

function validate(value: CachedTraining | undefined): CachedTraining | null {
  if (!value || typeof value.dirty !== 'boolean' || (value.base !== null && typeof value.base !== 'string')) return null;
  return { ...value, state: validateTrainingPlan(value.state) };
}

export function readTrainingLocal(userId?: string): CachedTraining | null {
  try {
    const raw = localStorage.getItem(userId ? key(userId) : demoKey);
    if (!raw) return null;
    const value = JSON.parse(raw);
    return userId ? validate(value) : { state: validateTrainingPlan(value), base: null, dirty: false };
  } catch { return null; }
}

function withCache<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('tuudo-training-cache', 1);
    let blocked = false;
    open.onupgradeneeded = () => open.result.createObjectStore('plans');
    open.onerror = () => reject(open.error);
    open.onblocked = () => {
      blocked = true;
      reject(new Error('O armazenamento local de treinos está ocupado.'));
    };
    open.onsuccess = () => {
      const db = open.result;
      if (blocked) { db.close(); return; }
      try {
        const transaction = db.transaction('plans', mode);
        const request = run(transaction.objectStore('plans'));
        transaction.oncomplete = () => { db.close(); resolve(request.result); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
      } catch (error) { db.close(); reject(error); }
    };
  });
}

export async function readTrainingCache(userId: string) {
  const local = databaseUsers.has(userId) ? null : readTrainingLocal(userId);
  if (local) return local;
  try {
    const cached = validate(await withCache('readonly', store => store.get(userId)));
    if (cached) databaseUsers.add(userId);
    return cached;
  }
  catch { return null; }
}

export async function writeTrainingCache(userId: string, value: CachedTraining) {
  if (!databaseUsers.has(userId)) {
    try { localStorage.setItem(key(userId), JSON.stringify(value)); return; }
    catch { /* Fall back to IndexedDB when localStorage is unavailable or full. */ }
  }
  await withCache('readwrite', store => store.put(value, userId));
  databaseUsers.add(userId);
  try { localStorage.removeItem(key(userId)); } catch { /* The IndexedDB copy is authoritative in this tab. */ }
}

export async function clearTrainingCache(userId: string) {
  await withCache('readwrite', store => store.delete(userId));
  localStorage.removeItem(key(userId));
  databaseUsers.delete(userId);
}
