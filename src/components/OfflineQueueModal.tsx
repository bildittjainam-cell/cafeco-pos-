import { createPortal } from 'react-dom';
import { RefreshCw, Wifi, WifiOff, X } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useOfflineSync } from '@/hooks/useOfflineSync';

interface OfflineQueueModalProps {
  onClose: () => void;
}

export function OfflineQueueModal({ onClose }: OfflineQueueModalProps) {
  const { tenant } = useAuthStore();
  const { isOnline, pendingCount, pendingOrders, isSyncing, syncPendingOrders } =
    useOfflineSync(tenant.id);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Wifi className="h-5 w-5 text-success" />
            ) : (
              <WifiOff className="h-5 w-5 text-danger" />
            )}
            <div>
              <h3 className="text-base font-bold text-ink">Offline Sync &amp; IndexedDB Queue</h3>
              <p className="text-xs text-ink-muted">
                Status: {isOnline ? 'Connected to Network' : 'Offline Mode Active'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex items-center justify-center rounded-xl bg-elevated text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl border border-border bg-elevated/60 p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-ink-muted">Queued Offline Orders</div>
              <div className="text-2xl font-black text-ink">{pendingCount}</div>
            </div>
            <button
              type="button"
              disabled={!isOnline || isSyncing || pendingCount === 0}
              onClick={() => void syncPendingOrders()}
              className="touch-target flex items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-white disabled:opacity-40"
            >
              <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
              Sync Now
            </button>
          </div>

          {pendingOrders.length > 0 ? (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {pendingOrders.map((po) => (
                <div
                  key={po.client_order_id}
                  className="flex items-center justify-between rounded-xl border border-accent/30 bg-accent-soft px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-ink">
                      Local Token #{String(po.local_token_number).padStart(2, '0')}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {po.items.length} items • {po.payment_method.toUpperCase()}
                    </div>
                  </div>
                  <span className="font-bold text-accent">
                    {tenant.currency_symbol}
                    {po.total_amount.toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-border p-5 text-center text-xs text-ink-muted">
              All orders are synced. If Wi-Fi or 5G drops, new POS orders are automatically stored in IndexedDB and synced when connectivity returns.
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
