import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useOnlineSyncStatus } from '../../lib/offlineSync';

export const OfflineSyncBar: React.FC = () => {
  const { isOnline, pendingCount, syncNow } = useOnlineSyncStatus();

  if (isOnline && pendingCount === 0) {
    return null;
  }

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[11px] font-semibold text-amber-800">
      {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
      <span>
        {isOnline ? 'Online' : 'Offline Mode'} · {pendingCount} pending sync
      </span>
      {isOnline && pendingCount > 0 && (
        <button
          type="button"
          onClick={() => void syncNow()}
          className="inline-flex cursor-pointer items-center gap-1 rounded bg-amber-800 px-2 py-0.5 text-[10px] font-bold text-white"
        >
          <RefreshCw className="h-2.5 w-2.5" />
          Sync Now
        </button>
      )}
    </div>
  );
};

