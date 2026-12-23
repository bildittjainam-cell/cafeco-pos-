import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Coffee } from 'lucide-react';
import { useTenant } from '@/hooks/useTenant';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';

export function TokenBoardPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const { tenant } = useTenant(tenantSlug);
  const { orders } = useRealtimeOrders(tenant.id, false);

  const preparing = useMemo(
    () => orders.filter((o) => o.status === 'pending' || o.status === 'preparing'),
    [orders]
  );

  const ready = useMemo(() => orders.filter((o) => o.status === 'ready'), [orders]);

  return (
    <div className="min-h-screen bg-canvas text-ink p-6 flex flex-col gap-6">
      {/* Header */}
      <header className="glass-panel rounded-2xl px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30">
            <Coffee className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-black tracking-tight">{tenant.name}</h1>
            <p className="text-xs text-ink-muted">Live Pickup Token Board</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
            ● Live
          </div>
          <div className="text-xs text-ink-muted">
            {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      </header>

      {/* Split Board */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Preparing */}
        <section className="glass-panel rounded-3xl p-6 flex flex-col">
          <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
            <div className="flex items-center gap-2.5">
              <Clock className="h-6 w-6 text-amber-400" />
              <h2 className="text-2xl font-black tracking-tight">Now Preparing</h2>
            </div>
            <span className="rounded-full bg-amber-500/15 px-3 py-1 text-sm font-bold text-amber-400">
              {preparing.length}
            </span>
          </div>

          {preparing.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-ink-muted">
              No orders in prep
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {preparing.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 text-center"
                >
                  <div className="text-4xl font-black tracking-tight text-amber-300">
                    #{String(o.token_number).padStart(2, '0')}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold uppercase text-ink-muted">
                    {o.source === 'qr' ? 'QR Pickup' : o.order_type}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Ready */}
        <section className="glass-panel rounded-3xl p-6 flex flex-col border-emerald-500/30">
          <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-6 w-6 text-emerald-400" />
              <h2 className="text-2xl font-black tracking-tight text-emerald-400">
                Ready for Pickup
              </h2>
            </div>
            <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-400">
              {ready.length}
            </span>
          </div>

          {ready.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-sm text-ink-muted">
              Tokens will appear here when ready at the window
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {ready.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 p-5 text-center shadow-lg shadow-emerald-500/20 animate-pulse"
                >
                  <div className="text-5xl font-black tracking-tight text-emerald-300">
                    #{String(o.token_number).padStart(2, '0')}
                  </div>
                  <div className="mt-1 text-xs font-bold uppercase text-emerald-200">
                    Collect at Window
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
