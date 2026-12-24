import { useEffect, useMemo, useState } from 'react';
import { Check, CheckCircle2, Clock, Flame, Play, Volume2, VolumeX } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import { useTenant } from '@/hooks/useTenant';
import type { OrderWithItems } from '@/types/pos';

function formatElapsed(createdAt: string, nowMs: number): { label: string; minutes: number } {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return {
    label: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
    minutes: mins,
  };
}

export function KitchenDisplay() {
  const { tenant } = useAuthStore();
  const [soundOn, setSoundOn] = useState(true);
  const [stationFilter, setStationFilter] = useState<'all' | 'Hot Kitchen' | 'Barista Bar'>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { orders, updateOrderStatus, toggleItemBump } = useRealtimeOrders(tenant.id, soundOn);
  const { menuItems } = useTenant();

  const stationByMenuItemId = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of menuItems) {
      map.set(m.id, m.kds_station);
    }
    return map;
  }, [menuItems]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const activeOrders = useMemo(() => {
    return orders
      .filter((o) => o.status === 'pending' || o.status === 'preparing' || o.status === 'ready')
      .map((o) => {
        if (stationFilter === 'all') return o;
        const matchingItems = o.order_items.filter((item) => {
          const station = item.menu_item_id
            ? stationByMenuItemId.get(item.menu_item_id) ?? 'Hot Kitchen'
            : 'Hot Kitchen';
          return station === stationFilter;
        });
        return { ...o, order_items: matchingItems };
      })
      .filter((o) => o.order_items.length > 0)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [orders, stationFilter, stationByMenuItemId]);

  const getAgingStyle = (minutes: number) => {
    if (minutes >= 10) {
      return {
        border: 'border-danger/70',
        headerBg: 'bg-rose-600/90 text-white',
        badge: 'Delayed',
      };
    }
    if (minutes >= 5) {
      return {
        border: 'border-amber-500/70',
        headerBg: 'bg-amber-500 text-black',
        badge: 'Aging',
      };
    }
    return {
      border: 'border-emerald-500/50',
      headerBg: 'bg-emerald-600/90 text-white',
      badge: 'On Time',
    };
  };

  const handleNextAction = (order: OrderWithItems) => {
    if (order.status === 'pending') {
      void updateOrderStatus(order.id, 'preparing');
    } else if (order.status === 'preparing') {
      void updateOrderStatus(order.id, 'ready');
    } else if (order.status === 'ready') {
      void updateOrderStatus(order.id, 'completed');
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4 space-y-4">
      {/* KDS Header Bar */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Flame className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-ink">Live Kitchen Display</h2>
              <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-bold text-success">
                {activeOrders.length} Active
              </span>
            </div>
            <p className="text-xs text-ink-muted">
              Green &lt;5m • Amber 5–10m • Red &gt;10m
            </p>
          </div>
        </div>

        {/* Station Filter */}
        <div className="flex items-center gap-1.5 rounded-xl bg-elevated p-1 border border-border">
          {(['all', 'Hot Kitchen', 'Barista Bar'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStationFilter(st)}
              className={`touch-target rounded-lg px-3.5 text-xs font-semibold transition ${
                stationFilter === st
                  ? 'bg-accent text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {st === 'all' ? 'All Stations' : st}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setSoundOn((s) => !s)}
          className={`touch-target flex items-center gap-2 rounded-xl border px-4 text-xs font-semibold transition ${
            soundOn
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-border bg-elevated text-ink-muted'
          }`}
        >
          {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          {soundOn ? 'Sound On' : 'Muted'}
        </button>
      </div>

      {/* Tickets Grid */}
      {activeOrders.length === 0 ? (
        <div className="glass-panel rounded-3xl p-16 text-center text-ink-muted">
          <CheckCircle2 className="mx-auto h-12 w-12 text-success/60 mb-3" />
          <p className="text-base font-semibold text-ink">All caught up!</p>
          <p className="text-xs mt-1">New POS & QR orders will appear here automatically.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {activeOrders.map((order) => {
            const elapsed = formatElapsed(order.created_at, nowMs);
            const aging = getAgingStyle(elapsed.minutes);

            return (
              <div
                key={order.id}
                className={`flex flex-col justify-between overflow-hidden rounded-2xl border-2 bg-surface shadow-xl ${aging.border}`}
              >
                {/* Ticket Header */}
                <div>
                  <div className={`flex items-center justify-between px-4 py-3 ${aging.headerBg}`}>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-black/30 px-2 py-0.5 text-xs font-black">
                          #{String(order.token_number).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-bold uppercase tracking-wide">
                          {order.source === 'qr' ? 'QR Order' : order.order_type}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-85 mt-0.5">
                        {order.table_label ?? order.order_number}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center justify-end gap-1 font-mono text-base font-black">
                        <Clock className="h-3.5 w-3.5" />
                        {elapsed.label}
                      </div>
                      <div className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                        {order.status}
                      </div>
                    </div>
                  </div>

                  {/* Ticket Line Items */}
                  <div className="p-3.5 space-y-2">
                    {order.order_items.map((item) => {
                      const mods = Array.isArray(item.selected_modifiers_json)
                        ? (item.selected_modifiers_json as { name: string }[])
                        : [];
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void toggleItemBump(order.id, item.id, !item.is_bumped)}
                          className={`touch-target w-full rounded-xl border p-3 text-left transition flex items-start gap-2.5 ${
                            item.is_bumped
                              ? 'border-success/30 bg-success/10 opacity-60'
                              : 'border-border bg-elevated/70 hover:border-ink/25'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              item.is_bumped
                                ? 'border-success bg-emerald-500 text-black'
                                : 'border-white/30'
                            }`}
                          >
                            {item.is_bumped && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`text-sm font-bold ${
                                item.is_bumped ? 'line-through text-ink-muted' : 'text-ink'
                              }`}
                            >
                              {item.quantity}× {item.item_name_snapshot}
                            </div>
                            {mods.length > 0 && (
                              <div className="text-xs text-ink-muted mt-0.5">
                                {mods.map((m) => m.name).join(' • ')}
                              </div>
                            )}
                            {item.kitchen_notes && (
                              <div className="mt-1 inline-block rounded bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                Note: {item.kitchen_notes}
                              </div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                    {order.notes && (
                      <div className="rounded-xl bg-accent-soft border border-amber-500/25 px-3 py-2 text-xs text-amber-300">
                        Order Note: {order.notes}
                      </div>
                    )}
                  </div>
                </div>

                {/* One-Tap Bump Action */}
                <div className="border-t border-border p-3">
                  <button
                    type="button"
                    onClick={() => handleNextAction(order)}
                    className={`touch-target w-full rounded-xl py-3 text-sm font-bold flex items-center justify-center gap-2 transition ${
                      order.status === 'pending'
                        ? 'bg-amber-500 text-black hover:bg-amber-400'
                        : order.status === 'preparing'
                        ? 'bg-emerald-500 text-black hover:bg-emerald-400'
                        : 'bg-accent text-white hover:bg-accent-hover'
                    }`}
                  >
                    {order.status === 'pending' && (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        Start Preparing
                      </>
                    )}
                    {order.status === 'preparing' && (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Mark Ready
                      </>
                    )}
                    {order.status === 'ready' && (
                      <>
                        <Check className="h-4 w-4" />
                        Complete / Handover
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
