import { useCallback, useEffect, useState } from 'react';

const QUEUE_KEY = 'gorod_offline_sync_queue_v1';
const DRAFT_PREFIX = 'gorod_autosave_draft_v1:';

export interface OfflineMutationItem {
  id: string;
  label: string;
  rpcName?: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type SyncHandler = (item: OfflineMutationItem) => Promise<void>;

let registeredHandler: SyncHandler | null = null;

export function registerOfflineSyncHandler(handler: SyncHandler): void {
  registeredHandler = handler;
}

export function getOfflineQueue(): OfflineMutationItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as OfflineMutationItem[]) : [];
  } catch {
    return [];
  }
}

function saveOfflineQueue(items: OfflineMutationItem[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('gorod:sync-changed'));
}

export function enqueueOfflineMutation(
  label: string,
  payload: Record<string, unknown>,
  rpcName?: string
): OfflineMutationItem {
  const item: OfflineMutationItem = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label,
    rpcName,
    payload,
    createdAt: new Date().toISOString(),
  };
  const next = [...getOfflineQueue(), item];
  saveOfflineQueue(next);
  return item;
}

export async function flushOfflineQueue(): Promise<{ synced: number; remaining: number }> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { synced: 0, remaining: getOfflineQueue().length };
  }
  const queue = getOfflineQueue();
  if (queue.length === 0 || !registeredHandler) {
    return { synced: 0, remaining: queue.length };
  }

  const remaining: OfflineMutationItem[] = [];
  let synced = 0;
  for (const item of queue) {
    try {
      await registeredHandler(item);
      synced += 1;
    } catch {
      remaining.push(item);
    }
  }
  saveOfflineQueue(remaining);
  return { synced, remaining: remaining.length };
}

export function useOnlineSyncStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [pendingCount, setPendingCount] = useState(() => getOfflineQueue().length);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const syncNow = useCallback(async () => {
    const res = await flushOfflineQueue();
    setPendingCount(res.remaining);
    if (res.synced > 0 || res.remaining === 0) {
      setLastSyncedAt(new Date().toISOString());
    }
    return res;
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const onOffline = () => setIsOnline(false);
    const onQueueChange = () => setPendingCount(getOfflineQueue().length);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('gorod:sync-changed', onQueueChange);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('gorod:sync-changed', onQueueChange);
    };
  }, [syncNow]);

  return { isOnline, pendingCount, lastSyncedAt, syncNow };
}

/**
 * Autosaves any form/state object to localStorage immediately as users type or update fields.
 */
export function useAutosaveDraft<T>(key: string, initialValue: T) {
  const fullKey = `${DRAFT_PREFIX}${key}`;
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const saved = window.localStorage.getItem(fullKey);
      return saved ? (JSON.parse(saved) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(fullKey, JSON.stringify(value));
      setSavedAt(new Date().toLocaleTimeString());
    } catch {
      // ignore storage quota errors
    }
  }, [fullKey, value]);

  const clearDraft = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(fullKey);
    }
    setSavedAt(null);
  }, [fullKey]);

  return { value, setValue, savedAt, clearDraft };
}

