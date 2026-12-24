import { useMemo, useState } from 'react';
import { Check, Printer, Receipt, RotateCcw, Search } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import { supabase } from '@/lib/supabase';
import { triggerThermalPrint } from '@/lib/printer';
import { ThermalReceipt } from '@/components/ThermalReceipt';
import type { OrderWithItems } from '@/types/pos';

const REFUND_REASONS = [
  'Customer Request',
  'Wrong Item Prepared',
  'Kitchen Delay / Cancelled',
  'Duplicate Payment',
];

export function OrderHistoryPage() {
  const { tenant } = useAuthStore();
  const { orders, refetch } = useRealtimeOrders(tenant.id, false);

  const [filter, setFilter] = useState<'all' | 'paid' | 'refunded' | 'delivery'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [refundReason, setRefundReason] = useState(REFUND_REASONS[0]);
  const [localRefunds, setLocalRefunds] = useState<Record<string, number>>({});

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (filter === 'paid' && (o.payment_status === 'refunded' || localRefunds[o.id])) return false;
      if (filter === 'refunded' && o.payment_status !== 'refunded' && o.payment_status !== 'partial_refund' && !localRefunds[o.id]) return false;
      if (filter === 'delivery' && o.order_type !== 'delivery') return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        String(o.token_number).includes(q) ||
        (o.table_label?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [orders, filter, search, localRefunds]);

  const activeOrder: OrderWithItems | null =
    filtered.find((o) => o.id === selectedId) ?? filtered[0] ?? null;

  const toggleItemSelect = (itemId: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const refundAmount = useMemo(() => {
    if (!activeOrder) return 0;
    if (selectedItemIds.length === 0) return Number(activeOrder.total_amount);
    const itemsSum = activeOrder.order_items
      .filter((i) => selectedItemIds.includes(i.id))
      .reduce((s, i) => s + Number(i.line_total), 0);
    const subtotal = Number(activeOrder.subtotal) || 0;
    const discount = Number(activeOrder.discount_amount) || 0;
    const discountRatio = subtotal > 0 ? Math.max(0, 1 - discount / subtotal) : 1;
    const discountedSum = itemsSum * discountRatio;
    return Number((discountedSum * (1 + tenant.tax_rate_percent / 100)).toFixed(2));
  }, [activeOrder, selectedItemIds, tenant.tax_rate_percent]);

  const isActiveOrderRefunded = Boolean(
    activeOrder &&
      (activeOrder.payment_status === 'refunded' ||
        activeOrder.payment_status === 'partial_refund' ||
        localRefunds[activeOrder.id])
  );

  const handleRefund = async () => {
    if (!activeOrder || isActiveOrderRefunded) return;
    const isPartial =
      selectedItemIds.length > 0 && selectedItemIds.length < activeOrder.order_items.length;
    setLocalRefunds((prev) => ({ ...prev, [activeOrder.id]: refundAmount }));
    try {
      await supabase
        .from('orders')
        .update({
          payment_status: isPartial ? 'partial_refund' : 'refunded',
          refunded_amount: refundAmount,
          refund_reason: refundReason,
        })
        .eq('id', activeOrder.id);
      void refetch();
    } catch {
      // Demo mode fallback handled via localRefunds
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 space-y-5">
      {/* Header */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Receipt className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Order History &amp; Refunds</h2>
            <p className="text-xs text-ink-muted">{tenant.name} • Recent Transactions</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-elevated p-1 border border-border">
          {(
            [
              { id: 'all', label: `All (${orders.length})` },
              { id: 'paid', label: 'Settled' },
              { id: 'refunded', label: 'Refunded' },
              { id: 'delivery', label: 'Delivery' },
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

        <div className="relative min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search #token, order, table..."
            className="touch-target w-full rounded-xl border border-border bg-elevated pl-10 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 items-start">
        {/* Transactions List */}
        <div className="space-y-2.5">
          {filtered.map((order) => {
            const isRefunded =
              order.payment_status === 'refunded' ||
              order.payment_status === 'partial_refund' ||
              Boolean(localRefunds[order.id]);
            const isSelected = activeOrder?.id === order.id;

            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setSelectedId(order.id);
                  setSelectedItemIds([]);
                }}
                className={`touch-target w-full flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                  isSelected
                    ? 'border-accent bg-accent/10'
                    : 'border-border bg-surface hover:border-ink/25'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span className="rounded-xl bg-elevated px-3 py-1.5 font-mono text-sm font-black text-ink">
                    #{String(order.token_number).padStart(2, '0')}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-ink">
                      {order.table_label ?? order.order_type.toUpperCase()} • {order.order_number}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {new Date(order.created_at).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      • {order.order_items.length} items • {order.payment_method.toUpperCase()}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      isRefunded
                        ? 'bg-danger/10 text-danger'
                        : 'bg-success/10 text-success'
                    }`}
                  >
                    {isRefunded ? 'Refunded' : 'Settled'}
                  </span>
                  <span className={`text-base font-black ${isRefunded ? 'line-through text-ink-muted' : 'text-ink'}`}>
                    {tenant.currency_symbol}
                    {Number(order.total_amount).toFixed(0)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Order Inspector & Refund */}
        {activeOrder && (
          <aside className="glass-panel rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-lg font-bold text-ink">
                  Order #{String(activeOrder.token_number).padStart(2, '0')}
                </h3>
                <p className="text-xs text-ink-muted">
                  {activeOrder.order_number} • {activeOrder.payment_method.toUpperCase()}
                </p>
              </div>
              <span className="rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-bold text-success">
                {localRefunds[activeOrder.id] ? 'Refunded' : activeOrder.payment_status}
              </span>
            </div>

            <div>
              <div className="text-xs font-semibold text-ink-muted mb-2">
                Select items to refund (optional)
              </div>
              <div className="space-y-2">
                {activeOrder.order_items.map((item) => {
                  const checked = selectedItemIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleItemSelect(item.id)}
                      className={`touch-target w-full flex items-center justify-between rounded-xl border p-3 text-left text-xs transition ${
                        checked
                          ? 'border-accent bg-accent/10'
                          : 'border-border bg-elevated/60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            checked ? 'border-accent bg-accent text-white' : 'border-ink/25'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="font-bold text-ink">
                          {item.quantity}× {item.item_name_snapshot}
                        </span>
                      </div>
                      <span className="font-bold text-ink">
                        {tenant.currency_symbol}
                        {Number(item.line_total).toFixed(0)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs text-ink-muted mb-1.5">Refund Reason</label>
              <select
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className="touch-target w-full rounded-xl border border-border bg-elevated px-3 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
              >
                {REFUND_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-border">
              <button
                type="button"
                onClick={triggerThermalPrint}
                className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-border bg-elevated text-xs font-bold text-ink hover:border-accent"
              >
                <Printer className="h-4 w-4" />
                Reprint Receipt
              </button>
              <button
                type="button"
                disabled={isActiveOrderRefunded}
                onClick={() => void handleRefund()}
                className="touch-target flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" />
                Refund • {tenant.currency_symbol}
                {refundAmount.toFixed(0)}
              </button>
            </div>
          </aside>
        )}
      </div>

      <ThermalReceipt order={activeOrder} tenant={tenant} />
    </div>
  );
}
