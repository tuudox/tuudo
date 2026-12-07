import { supabase } from '../../lib/supabase';

export type FinancePendingWrite = {
  id: string;
  table: 'category_budgets' | 'finance_notification_preferences';
  onConflict: string;
  payload: Record<string, unknown>;
};

const queueKey = (userId: string) => `tuudo.finance.pending-writes.v1.${userId}`;
const activeFlushes = new Map<string, Promise<boolean>>();

export function readFinancePendingWrites(userId: string): FinancePendingWrite[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(queueKey(userId)) || '[]');
    return Array.isArray(value) ? value.filter((item): item is FinancePendingWrite => Boolean(item && typeof item === 'object' && typeof item.id === 'string' && (item.table === 'category_budgets' || item.table === 'finance_notification_preferences') && typeof item.onConflict === 'string' && item.payload && typeof item.payload === 'object')) : [];
  } catch { return []; }
}

function writeQueue(userId: string, writes: FinancePendingWrite[]) {
  if (writes.length) localStorage.setItem(queueKey(userId), JSON.stringify(writes));
  else localStorage.removeItem(queueKey(userId));
}

export function pendingFinanceWrites(userId: string, table?: FinancePendingWrite['table']) {
  return readFinancePendingWrites(userId).filter(write => !table || write.table === table);
}

export function queueFinanceUpsert(userId: string, write: Omit<FinancePendingWrite, 'id'>): Promise<boolean> {
  const rowKey = `${write.table}:${write.onConflict}:${Object.entries(write.payload).filter(([key]) => write.onConflict.split(',').includes(key)).map(([key,value]) => `${key}=${String(value)}`).join('|')}`;
  const current = readFinancePendingWrites(userId);
  const previous = current.find(item => `${item.table}:${item.onConflict}:${Object.entries(item.payload).filter(([key]) => item.onConflict.split(',').includes(key)).map(([key,value]) => `${key}=${String(value)}`).join('|')}` === rowKey);
  const writes = current.filter(item => item.id !== previous?.id);
  writes.push({ ...write, payload: { ...previous?.payload, ...write.payload }, id: previous?.id || crypto.randomUUID() });
  try { writeQueue(userId, writes); } catch { return Promise.resolve(false); }
  return flushFinancePendingWrites(userId);
}

export function flushFinancePendingWrites(userId: string): Promise<boolean> {
  const existing = activeFlushes.get(userId);
  if (existing) return existing;
  const task = (async () => {
    if (!supabase || !navigator.onLine) return false;
    while (navigator.onLine) {
      const queued = readFinancePendingWrites(userId)[0];
      if (!queued) return true;
      const response = await (supabase.from(queued.table) as any).upsert(queued.payload, { onConflict: queued.onConflict });
      if (response.error) return false;
      writeQueue(userId, readFinancePendingWrites(userId).filter(item => item.id !== queued.id));
    }
    return false;
  })().catch(() => false).finally(() => activeFlushes.delete(userId));
  activeFlushes.set(userId, task);
  return task;
}
