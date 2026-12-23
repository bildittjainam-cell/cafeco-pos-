import { useMemo, useState } from 'react';
import { Bike, CheckCircle2, Handshake, Truck, Zap } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_AGGREGATOR_ORDERS } from '@/lib/phase2DemoData';
import type { AggregatorOrder, AggregatorStatus } from '@/types/phase2';

export function AggregatorQueuePage() {
  const { tenant } = useAuthStore();
  const [orders, setOrders] = useState<AggregatorOrder[]>(DEMO_AGGREGATOR_ORDERS);
  const [filter, setFilter] = useState<'all' | 'incoming' | 'preparing' | 'ready'>('all');
  const [autoAccept, setAutoAccept] = useState(false);

  const activeOrders = useMemo(() => {
    const visible = orders.filter(
      (o) => o.status !== 'handed_over' && o.status !== 'rejected'
    );
    if (filter === 'all') return visible;
    return visible.filter((o) => o.status === filter);
  }, [orders, filter]);

  const setPrepTime = (id: string, mins: number) => {
    setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, prepMinutes: mins } : o)));
  };

  const updateStatus = (id: string, status: AggregatorStatus) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === id
          ? {
              ...o,
              status,
              riderName: o.riderName ?? (status === 'preparing' ? 'Arjun M.' : null),
              riderPin: o.riderPin ?? (status === 'preparing' ? '6412' : null),
              etaMinutes: status === 'preparing' ? 6 : status === 'ready' ? 0 : o.etaMinutes,
            }
          : o
      )
    );
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 space-y-5">
      {/* Top Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Truck className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Delivery Aggregator Queue</h2>
            <p className="text-xs text-ink-muted">
              Swiggy & Zomato • {activeOrders.length} Active Orders
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-elevated p-1 border border-white/10">
          {(
            [
              { id: 'all', label: `All (${orders.filter((o) => o.status !== 'handed_over' && o.status !== 'rejected').length})` },
              { id: 'incoming', label: 'New Incoming' },
              { id: 'preparing', label: 'Preparing' },
              { id: 'ready', label: 'Ready for Rider' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`touch-target rounded-lg px-3.5 text-xs font-semibold transition ${
                filter === t.id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAutoAccept((a) => !a)}
          className={`touch-target flex items-center gap-2 rounded-xl border px-4 text-xs font-bold transition ${
            autoAccept
              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
              : 'border-white/10 bg-elevated text-ink-muted'
          }`}
        >
          <Zap className="h-4 w-4" />
          Auto-Accept: {autoAccept ? 'On' : 'Off'}
        </button>
      </div>

      {/* Aggregator Columns */}
      {activeOrders.length === 0 ? (
        <div className="glass-panel rounded-3xl p-14 text-center text-ink-muted">
          <Bike className="mx-auto h-10 w-10 mb-2 opacity-40" />
          <p className="text-sm font-semibold text-ink">No active aggregator orders</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeOrders.map((order) => {
            const isSwiggy = order.provider === 'swiggy';
            const borderClass =
              order.status === 'incoming'
                ? 'border-accent/60'
                : order.status === 'preparing'
                ? 'border-amber-500/60'
                : 'border-emerald-500/60';

            return (
              <div
                key={order.id}
                className={`flex flex-col justify-between rounded-2xl border-2 bg-surface overflow-hidden ${borderClass}`}
              >
                <div>
                  <div className="flex items-center justify-between border-b border-white/10 bg-elevated/60 px-4 py-3">
                    <div>
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                          isSwiggy ? 'bg-orange-500 text-white' : 'bg-rose-600 text-white'
                        }`}
                      >
                        {order.provider} • {order.externalOrderCode}
                      </span>
                      <div className="mt-1 text-xs font-bold text-ink">
                        {order.status === 'incoming' && 'New Incoming Order'}
                        {order.status === 'preparing' && `Preparing • ${order.prepMinutes}m SLA`}
                        {order.status === 'ready' && 'Ready at Pickup Shelf'}
                      </div>
                    </div>
                    <span className="text-lg font-black text-ink">
                      {tenant.currency_symbol}
                      {order.totalAmount.toFixed(0)}
                    </span>
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="space-y-1.5">
                      {order.items.map((item, idx) => (
                        <div key={idx} className="text-sm font-semibold text-ink">
                          {item.quantity}× {item.name}
                          {item.notes && (
                            <span className="text-xs font-normal text-ink-muted"> — {item.notes}</span>
                          )}
                        </div>
                      ))}
                    </div>

                    {order.status === 'incoming' && (
                      <div className="pt-2 border-t border-white/10">
                        <div className="text-[11px] font-semibold text-ink-muted mb-2">
                          Select Prep Time
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                          {[10, 15, 20].map((mins) => (
                            <button
                              key={mins}
                              type="button"
                              onClick={() => setPrepTime(order.id, mins)}
                              className={`touch-target rounded-xl border text-xs font-bold transition ${
                                order.prepMinutes === mins
                                  ? 'border-accent bg-accent/15 text-accent'
                                  : 'border-white/10 bg-elevated text-ink-muted'
                              }`}
                            >
                              {mins} min
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {order.riderName && (
                      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/70 px-3.5 py-2.5 text-xs">
                        <div>
                          <div className="text-[10px] text-ink-muted uppercase">Assigned Rider</div>
                          <div className="font-bold text-ink">
                            {order.riderName}{' '}
                            {order.etaMinutes !== null && order.etaMinutes > 0
                              ? `(Arriving ${order.etaMinutes}m)`
                              : '(At Counter)'}
                          </div>
                        </div>
                        {order.riderPin && (
                          <span className="rounded-lg bg-surface px-2.5 py-1 font-mono font-bold text-accent border border-white/10">
                            PIN {order.riderPin}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-white/10 p-3">
                  {order.status === 'incoming' && (
                    <div className="grid grid-cols-[100px_1fr] gap-2">
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, 'rejected')}
                        className="touch-target rounded-xl bg-rose-500/15 text-xs font-bold text-rose-400 hover:bg-rose-500/25"
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(order.id, 'preparing')}
                        className="touch-target rounded-xl bg-accent text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover"
                      >
                        Accept &amp; KOT
                      </button>
                    </div>
                  )}

                  {order.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order.id, 'ready')}
                      className="touch-target w-full rounded-xl bg-emerald-500 text-xs font-bold text-black hover:bg-emerald-400 flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Mark Ready for Rider
                    </button>
                  )}

                  {order.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order.id, 'handed_over')}
                      className="touch-target w-full rounded-xl border border-white/15 bg-elevated text-xs font-bold text-ink hover:border-accent flex items-center justify-center gap-1.5"
                    >
                      <Handshake className="h-4 w-4" />
                      Confirm Rider Handover
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
