import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Printer, QrCode, ShoppingBag, Sparkles, UtensilsCrossed } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useCart } from '@/hooks/useCart';
import { DEMO_TABLES } from '@/lib/phase2DemoData';
import type { DiningTable, TableStatus } from '@/types/phase2';
import { triggerThermalPrint } from '@/lib/printer';
import { ThermalReceipt } from '@/components/ThermalReceipt';

export function FloorPlanPage() {
  const navigate = useNavigate();
  const { tenant } = useAuthStore();
  const { setOrderType, setTableLabel } = useCart();

  const [tables, setTables] = useState<DiningTable[]>(DEMO_TABLES);
  const [selectedId, setSelectedId] = useState<string>(DEMO_TABLES[4].id);
  const [showQrModal, setShowQrModal] = useState(false);

  const selectedTable = tables.find((t) => t.id === selectedId) ?? tables[0];

  const zones = useMemo(() => {
    const map = new Map<string, DiningTable[]>();
    for (const t of tables) {
      const list = map.get(t.zone) ?? [];
      list.push(t);
      map.set(t.zone, list);
    }
    return Array.from(map.entries());
  }, [tables]);

  const occupiedCount = tables.filter((t) => t.status === 'occupied' || t.status === 'bill_requested').length;

  const statusStyles: Record<TableStatus, { card: string; badge: string; label: string }> = {
    available: {
      card: 'border-white/10 bg-surface hover:border-white/25',
      badge: 'bg-elevated text-ink-muted',
      label: 'Available',
    },
    occupied: {
      card: 'border-accent/60 bg-accent/10',
      badge: 'bg-accent text-white',
      label: 'Occupied',
    },
    bill_requested: {
      card: 'border-amber-500/70 bg-amber-500/10',
      badge: 'bg-amber-500 text-black',
      label: 'Bill',
    },
    cleaning: {
      card: 'border-sky-500/60 bg-sky-500/10',
      badge: 'bg-sky-500 text-black',
      label: 'Cleaning',
    },
  };

  const minsSince = (iso: string | null) => {
    if (!iso) return '0m';
    const m = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
    return `${m}m`;
  };

  const handleClearTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? {
              ...t,
              status: t.status === 'cleaning' ? 'available' : 'cleaning',
              activeOrder: null,
              occupiedSince: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const handleOpenInPos = (table: DiningTable) => {
    setOrderType('dine_in');
    setTableLabel(table.code);
    navigate('/pos');
  };

  const tableQrUrl = `${window.location.origin}/menu/${tenant.slug}?table=${encodeURIComponent(selectedTable.code)}`;

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 space-y-5">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <UtensilsCrossed className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Floor Plan & Patio Tables</h2>
            <p className="text-xs text-ink-muted">
              {occupiedCount} of {tables.length} tables active
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
          <span className="flex items-center gap-1.5 text-ink-muted">
            <span className="h-2.5 w-2.5 rounded-full border border-white/40" /> Available
          </span>
          <span className="flex items-center gap-1.5 text-accent">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" /> Occupied
          </span>
          <span className="flex items-center gap-1.5 text-amber-400">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Bill Requested
          </span>
          <span className="flex items-center gap-1.5 text-sky-400">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Cleaning
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5 items-start">
        {/* Left: Zones & Table Cards */}
        <div className="space-y-6">
          {zones.map(([zoneName, zoneTables]) => (
            <section key={zoneName} className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">{zoneName}</h3>
                <span className="text-xs text-ink-muted">{zoneTables.length} Tables</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                {zoneTables.map((table) => {
                  const style = statusStyles[table.status];
                  const isSelected = table.id === selectedTable.id;
                  return (
                    <button
                      key={table.id}
                      type="button"
                      onClick={() => setSelectedId(table.id)}
                      className={`touch-target flex flex-col justify-between rounded-2xl border-2 p-4 text-left min-h-[120px] transition ${
                        style.card
                      } ${isSelected ? 'ring-2 ring-accent ring-offset-2 ring-offset-canvas' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-black text-ink">{table.code}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${style.badge}`}>
                          {table.status === 'available' ? `${table.seats}-Seater` : style.label}
                        </span>
                      </div>

                      <div className="mt-4 flex items-end justify-between text-xs">
                        {table.status === 'available' ? (
                          <span className="text-ink-muted">Available</span>
                        ) : table.status === 'cleaning' ? (
                          <span className="text-sky-400 font-semibold flex items-center gap-1">
                            <Sparkles className="h-3.5 w-3.5" />
                            Cleaning • {minsSince(table.occupiedSince)}
                          </span>
                        ) : (
                          <>
                            <span className="text-ink-muted">{minsSince(table.occupiedSince)}</span>
                            <span className="text-sm font-black text-ink">
                              {tenant.currency_symbol}
                              {Number(table.activeOrder?.total_amount ?? 0).toFixed(0)}
                            </span>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Right: Active Table Inspector */}
        <aside className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="text-lg font-bold text-ink">Table {selectedTable.code}</h3>
              <p className="text-xs text-ink-muted">
                {selectedTable.seats}-Seater • {statusStyles[selectedTable.status].label}
                {selectedTable.occupiedSince && selectedTable.status !== 'available'
                  ? ` (${minsSince(selectedTable.occupiedSince)})`
                  : ''}
              </p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusStyles[selectedTable.status].badge}`}>
              {selectedTable.activeOrder ? `#${selectedTable.activeOrder.token_number}` : statusStyles[selectedTable.status].label}
            </span>
          </div>

          {selectedTable.activeOrder ? (
            <div className="space-y-2.5 max-h-[280px] overflow-y-auto">
              {selectedTable.activeOrder.order_items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-ink">
                      {item.quantity}× {item.item_name_snapshot}
                    </div>
                    {item.kitchen_notes && (
                      <div className="text-[11px] text-ink-muted">{item.kitchen_notes}</div>
                    )}
                  </div>
                  <span className="font-bold text-ink">
                    {tenant.currency_symbol}
                    {Number(item.line_total).toFixed(0)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-xs text-ink-muted">
              No active bill on {selectedTable.code}. Tap below to start an order.
            </div>
          )}

          {selectedTable.activeOrder && (
            <div className="flex items-center justify-between border-t border-white/10 pt-3">
              <span className="text-xs text-ink-muted">Live Bill Total (incl. GST)</span>
              <span className="text-xl font-black text-ink">
                {tenant.currency_symbol}
                {Number(selectedTable.activeOrder.total_amount).toFixed(0)}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-elevated text-xs font-semibold text-ink hover:border-accent"
            >
              <QrCode className="h-4 w-4" />
              Table QR
            </button>
            <button
              type="button"
              disabled={!selectedTable.activeOrder}
              onClick={triggerThermalPrint}
              className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-elevated text-xs font-semibold text-ink hover:border-accent disabled:opacity-40"
            >
              <Printer className="h-4 w-4" />
              Print Bill
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleOpenInPos(selectedTable)}
              className="touch-target flex items-center justify-center gap-1.5 rounded-xl bg-elevated border border-accent/40 text-xs font-bold text-accent hover:bg-accent hover:text-white transition"
            >
              <ShoppingBag className="h-4 w-4" />
              Open in POS
            </button>
            <button
              type="button"
              onClick={() => handleClearTable(selectedTable.id)}
              className="touch-target flex items-center justify-center gap-1.5 rounded-xl bg-accent text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover transition"
            >
              <CheckCircle2 className="h-4 w-4" />
              {selectedTable.status === 'cleaning' ? 'Mark Available' : 'Clear Table'}
            </button>
          </div>
        </aside>
      </div>

      {showQrModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowQrModal(false)}
        >
          <div
            className="glass-panel rounded-3xl p-6 text-center max-w-xs w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-base font-bold text-ink">QR Menu • {selectedTable.code}</h4>
            <div className="my-4 inline-block rounded-2xl bg-white p-3">
              <QRCodeSVG value={tableQrUrl} size={180} />
            </div>
            <p className="text-[11px] text-ink-muted break-all">{tableQrUrl}</p>
            <button
              type="button"
              onClick={() => setShowQrModal(false)}
              className="touch-target mt-4 w-full rounded-xl bg-accent text-xs font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      <ThermalReceipt order={selectedTable.activeOrder} tenant={tenant} />
    </div>
  );
}
