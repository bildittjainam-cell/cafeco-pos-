import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Edit3,
  Lock,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useTenant } from '@/hooks/useTenant';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import { DEMO_SHIFT } from '@/lib/demoData';
import { supabase } from '@/lib/supabase';
import type { MenuItemWithModifiers } from '@/types/pos';
import { MenuItemEditorModal } from './MenuItemEditorModal';
import { StaffSettingsPanel } from './StaffSettingsPanel';
import { useAuditStore } from './auditStore';

const DENOMINATIONS = [500, 200, 100, 50, 20, 10] as const;

const HOURLY_RHYTHM = [
  { label: '8a', amount: 3200 },
  { label: '9a', amount: 5800 },
  { label: '10a', amount: 8900, peak: true },
  { label: '11a', amount: 8400, peak: true },
  { label: '12p', amount: 6500 },
  { label: '1p', amount: 4200 },
  { label: '2p', amount: 2100 },
];

export function AdminDashboard() {
  const { activeStaff } = useAuthStore();
  const { tenant, categories, menuItems, fromSupabase, toggleItemAvailability, addMenuItem, refetch } =
    useTenant();
  const { orders } = useRealtimeOrders(tenant.id, false);
  const { logAction } = useAuditStore();

  const [tab, setTab] = useState<'overview' | 'stock' | 'shift' | 'settings'>('overview');
  const [sharedMods, setSharedMods] = useState([
    { id: 'mod-oat', name: 'Oat Milk', note: 'Used in 12 drinks', inStock: true },
    { id: 'mod-almond', name: 'Almond Milk', note: 'Used in 12 drinks', inStock: true },
    { id: 'mod-decaf', name: 'Extra Espresso Shot', note: 'Single-origin shot', inStock: true },
  ]);
  const [timeframe, setTimeframe] = useState<'today' | 'week' | 'month'>('today');
  const [editingItem, setEditingItem] = useState<MenuItemWithModifiers | null>(null);
  const [counts, setCounts] = useState<Record<number, number>>({
    500: 4,
    200: 2,
    100: 3,
    50: 2,
    20: 5,
    10: 5,
  });
  const [handoverNote, setHandoverNote] = useState('');
  const [shiftClosed, setShiftClosed] = useState(false);

  const multiplier = timeframe === 'today' ? 1 : timeframe === 'week' ? 6.4 : 26;

  const metrics = useMemo(() => {
    const paid = orders.filter((o) => o.status !== 'cancelled');
    const revenue = paid.reduce((s, o) => s + Number(o.total_amount), 0) * multiplier;
    const count = Math.round(paid.length * multiplier);
    const aov = count > 0 ? revenue / count : 0;

    const byMethod = { cash: 0, upi: 0, card: 0, split: 0 };
    const topItemMap = new Map<string, { name: string; qty: number; revenue: number; image?: string | null }>();

    for (const o of paid) {
      byMethod[o.payment_method] =
        (byMethod[o.payment_method] ?? 0) + Number(o.total_amount) * multiplier;
      for (const item of o.order_items) {
        const cur = topItemMap.get(item.item_name_snapshot) ?? {
          name: item.item_name_snapshot,
          qty: 0,
          revenue: 0,
          image: menuItems.find((m) => m.id === item.menu_item_id)?.image_url,
        };
        cur.qty += item.quantity;
        cur.revenue += Number(item.line_total);
        topItemMap.set(item.item_name_snapshot, cur);
      }
    }

    const topItems = Array.from(topItemMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 4);

    return { revenue, count, aov, byMethod, topItems };
  }, [orders, multiplier, menuItems]);

  const countedCash = DENOMINATIONS.reduce((sum, d) => sum + d * (counts[d] ?? 0), 0);
  const expectedCash = DEMO_SHIFT.opening_cash + metrics.byMethod.cash;
  const cashVariance = countedCash - expectedCash;

  const handleSaveMenuItem = async (
    updated: Partial<MenuItemWithModifiers> & { id: string }
  ) => {
    if (updated.id === '__new__') {
      await addMenuItem({
        tenant_id: tenant.id,
        category_id: updated.category_id ?? categories[0]?.id ?? '',
        name: updated.name ?? 'New Item',
        description: null,
        base_price: updated.base_price ?? 150,
        image_url: updated.image_url ?? null,
        is_veg: updated.is_veg ?? true,
        is_available: true,
        sku: null,
        kds_station: updated.kds_station ?? 'Hot Kitchen',
        sort_order: menuItems.length + 1,
        modifier_groups: [],
      });
      logAction(activeStaff?.full_name ?? 'Owner', 'MENU_CREATE', `Added ${updated.name}`);
      return;
    }
    if (fromSupabase) {
      await supabase
        .from('menu_items')
        .update({
          name: updated.name,
          category_id: updated.category_id,
          base_price: updated.base_price,
          is_veg: updated.is_veg,
          kds_station: updated.kds_station,
          image_url: updated.image_url,
        })
        .eq('id', updated.id);
      void refetch();
    }
    logAction(activeStaff?.full_name ?? 'Owner', 'MENU_EDIT', `Updated ${updated.name}`);
  };

  const escapeCsvCell = (val: string) => {
    const safe = /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const exportShiftCsv = () => {
    const rows = [
      ['Order Number', 'Token', 'Source', 'Status', 'Payment', 'Subtotal', 'GST', 'Total', 'Created At'],
      ...orders.map((o) => [
        o.order_number,
        String(o.token_number),
        o.source,
        o.status,
        o.payment_method,
        String(o.subtotal),
        String(o.tax_amount),
        String(o.total_amount),
        o.created_at,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cafyco-z-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const qrMenuUrl = `${window.location.origin}/menu/${tenant.slug}`;

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      {/* Admin Sub-Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-ink">Owner Dashboard &amp; Shift Z-Report</h2>
          <p className="text-xs text-ink-muted">
            {tenant.name} • GSTIN {tenant.gst_number ?? 'Unregistered'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {tab === 'overview' && (
            <div className="flex items-center gap-1 rounded-xl bg-surface p-1 border border-border">
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'This Week' },
                  { id: 'month', label: 'This Month' },
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    timeframe === tf.id ? 'bg-elevated text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 rounded-xl bg-surface p-1 border border-border">
            {(
              [
                { id: 'overview', label: 'Live KPIs' },
                { id: 'stock', label: "Menu & 86'd Stock" },
                { id: 'shift', label: 'Shift Z-Report' },
                { id: 'settings', label: 'Staff & Settings' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`touch-target rounded-lg px-4 text-xs font-semibold transition ${
                  tab === t.id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: LIVE KPIs */}
      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel rounded-2xl p-4">
              <div className="text-xs text-ink-muted">Net Revenue</div>
              <div className="mt-1 text-2xl font-black text-ink">
                {tenant.currency_symbol}
                {metrics.revenue.toFixed(0)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-success">
                +14.2% vs last period
              </div>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="text-xs text-ink-muted">Total Orders</div>
              <div className="mt-1 text-2xl font-black text-ink">{metrics.count}</div>
              <div className="mt-1 text-[11px] text-ink-muted">POS + QR Self-Order</div>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="text-xs text-ink-muted">Average Ticket</div>
              <div className="mt-1 text-2xl font-black text-ink">
                {tenant.currency_symbol}
                {metrics.aov.toFixed(0)}
              </div>
              <div className="mt-1 text-[11px] text-success">Under 7m kitchen prep</div>
            </div>
            <div className="glass-panel rounded-2xl p-4">
              <div className="text-xs text-ink-muted">Payment Split</div>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-ink-muted">UPI</span>
                  <span className="font-bold text-success">
                    {tenant.currency_symbol}
                    {metrics.byMethod.upi.toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Cash</span>
                  <span className="font-bold text-accent">
                    {tenant.currency_symbol}
                    {metrics.byMethod.cash.toFixed(0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-ink-muted">Card</span>
                  <span className="font-bold text-ink">
                    {tenant.currency_symbol}
                    {metrics.byMethod.card.toFixed(0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Hourly Sales Rhythm + Top Moving Items */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr] gap-4">
            <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-accent" />
                  Hourly Sales Rhythm
                </h3>
                <span className="text-xs text-ink-muted">Peak: 10 AM – 12 PM</span>
              </div>
              <div className="flex items-end justify-between gap-2 h-44 pt-4">
                {HOURLY_RHYTHM.map((bar) => {
                  const pct = Math.round((bar.amount / 9000) * 100);
                  return (
                    <div key={bar.label} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                      <span className="text-[10px] font-semibold text-ink-muted">
                        {tenant.currency_symbol}
                        {(bar.amount / 1000).toFixed(1)}k
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-xl transition-all ${
                          bar.peak
                            ? 'bg-accent shadow-lg shadow-accent/25'
                            : 'bg-accent/25 border border-accent/40'
                        }`}
                      />
                      <span className="text-[11px] font-bold text-ink-muted">{bar.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-ink">Top Moving Items</h3>
                <button
                  type="button"
                  onClick={exportShiftCsv}
                  className="flex items-center gap-1 rounded-lg border border-border bg-elevated px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-accent"
                >
                  <Download className="h-3 w-3" />
                  CSV
                </button>
              </div>
              <div className="space-y-2.5">
                {metrics.topItems.map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-xl border border-border bg-elevated/60 p-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.image && (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-10 w-10 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-ink truncate">{item.name}</div>
                        <div className="text-[11px] text-ink-muted">{item.qty} sold</div>
                      </div>
                    </div>
                    <span className="text-xs font-black text-ink">
                      {tenant.currency_symbol}
                      {item.revenue.toFixed(0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* QR Window Sticker */}
          <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="rounded-xl bg-white p-2">
                <QRCodeSVG value={qrMenuUrl} size={72} />
              </div>
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-accent">
                  <QrCode className="h-4 w-4" />
                  Truck Window QR Self-Order Sticker
                </div>
                <p className="text-sm font-bold text-ink mt-0.5">{tenant.name}</p>
                <p className="text-xs text-ink-muted break-all">{qrMenuUrl}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MENU & 86'D STOCK TOGGLE + SHARED MODIFIERS */}
      {tab === 'stock' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="glass-panel rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-accent" />
                  Menu Editor &amp; 1-Tap &quot;Sold Out&quot; (86&apos;d) Toggle
                </h3>
                <p className="text-xs text-ink-muted">
                  Syncs immediately to Counter POS, KDS &amp; Customer QR Menu.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingItem({
                    id: '__new__',
                    tenant_id: tenant.id,
                    category_id: categories[0]?.id ?? '',
                    name: 'New Truck Special',
                    description: '',
                    base_price: 180,
                    image_url: null,
                    is_veg: true,
                    is_available: true,
                    sku: null,
                    kds_station: 'Hot Kitchen',
                    sort_order: menuItems.length + 1,
                    created_at: '',
                    updated_at: '',
                    modifier_groups: [],
                  })
                }
                className="touch-target flex items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover"
              >
                <Plus className="h-4 w-4" />
                New Item
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {menuItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between rounded-xl border p-3.5 transition ${
                    item.is_available
                      ? 'border-border bg-elevated/50'
                      : 'border-danger/40 bg-danger/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-12 w-12 rounded-lg object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-ink truncate">{item.name}</div>
                      <div className="text-xs text-ink-muted">
                        {tenant.currency_symbol}
                        {Number(item.base_price).toFixed(0)} • {item.kds_station}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingItem(item)}
                      title="Edit item"
                      className="touch-target flex items-center justify-center rounded-xl border border-border bg-surface px-3 text-ink-muted hover:text-ink hover:border-accent"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggleItemAvailability(item.id, !item.is_available)}
                      className={`touch-target rounded-xl px-4 text-xs font-bold transition ${
                        item.is_available
                          ? 'bg-success/10 text-success border border-success/30 hover:bg-rose-500/20 hover:text-rose-300'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {item.is_available ? 'In Stock' : "86'd"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Shared Modifiers Panel */}
          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-ink">Shared Modifiers</h3>
              <p className="text-xs text-ink-muted">
                Toggling a modifier updates all linked drinks.
              </p>
            </div>
            <div className="space-y-2.5">
              {sharedMods.map((mod) => (
                <div
                  key={mod.id}
                  className="flex items-center justify-between rounded-xl border border-border bg-elevated/60 p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-ink">{mod.name}</div>
                    <div className="text-[11px] text-ink-muted">{mod.note}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSharedMods((prev) =>
                        prev.map((m) => (m.id === mod.id ? { ...m, inStock: !m.inStock } : m))
                      )
                    }
                    className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                      mod.inStock
                        ? 'bg-success/10 text-success'
                        : 'bg-rose-500/20 text-danger'
                    }`}
                  >
                    {mod.inStock ? 'In Stock' : "86'd"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STAFF & SETTINGS */}
      {tab === 'settings' && <StaffSettingsPanel />}

      {/* TAB 3: SHIFT CLOSE & CASH RECONCILIATION */}
      {tab === 'shift' && (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">
          <div className="glass-panel rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-ink">Cash Drawer Denomination Count</h3>
              <p className="text-xs text-ink-muted">
                Opening Float: {tenant.currency_symbol}
                {DEMO_SHIFT.opening_cash.toFixed(0)} • Staff: {activeStaff?.full_name ?? 'Cashier'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DENOMINATIONS.map((denom) => {
                const qty = counts[denom] ?? 0;
                return (
                  <div
                    key={denom}
                    className="flex items-center justify-between rounded-xl border border-border bg-elevated/60 p-3.5"
                  >
                    <div>
                      <div className="text-sm font-bold text-ink">
                        {tenant.currency_symbol}
                        {denom}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {tenant.currency_symbol}
                        {(denom * qty).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setCounts((c) => ({ ...c, [denom]: Math.max(0, (c[denom] ?? 0) - 1) }))
                        }
                        className="h-10 w-10 rounded-lg bg-surface flex items-center justify-center text-ink hover:bg-white/10"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center text-sm font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCounts((c) => ({ ...c, [denom]: (c[denom] ?? 0) + 1 }))
                        }
                        className="h-10 w-10 rounded-lg bg-surface flex items-center justify-center text-ink hover:bg-white/10"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <h3 className="text-base font-bold text-ink flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                Shift Settlement Summary
              </h3>
              <div className="rounded-xl border border-border bg-elevated/60 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-ink-muted">
                  <span>Expected Cash (Float + Sales)</span>
                  <span className="font-bold text-ink">
                    {tenant.currency_symbol}
                    {expectedCash.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>Counted Cash in Drawer</span>
                  <span className="font-bold text-ink">
                    {tenant.currency_symbol}
                    {countedCash.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 text-sm font-black">
                  <span>Cash Variance</span>
                  <span
                    className={
                      cashVariance === 0
                        ? 'text-success'
                        : cashVariance > 0
                        ? 'text-accent'
                        : 'text-danger'
                    }
                  >
                    {cashVariance >= 0 ? '+' : ''}
                    {tenant.currency_symbol}
                    {cashVariance.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-elevated/60 p-4 space-y-1.5 text-xs">
                <div className="font-bold text-ink mb-1">
                  GST Filing Summary ({tenant.tax_rate_percent}%)
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>CGST ({(tenant.tax_rate_percent / 2).toFixed(1)}%)</span>
                  <span className="font-semibold text-ink">
                    {tenant.currency_symbol}
                    {((metrics.revenue * (tenant.tax_rate_percent / 100)) / 2).toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>SGST ({(tenant.tax_rate_percent / 2).toFixed(1)}%)</span>
                  <span className="font-semibold text-ink">
                    {tenant.currency_symbol}
                    {((metrics.revenue * (tenant.tax_rate_percent / 100)) / 2).toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs text-ink-muted mb-1.5">Handover Note</label>
                <textarea
                  rows={2}
                  value={handoverNote}
                  onChange={(e) => setHandoverNote(e.target.value)}
                  placeholder="e.g., Restocked oat milk & cups for evening shift"
                  className="w-full rounded-xl border border-border bg-elevated p-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={exportShiftCsv}
                className="touch-target w-full rounded-xl border border-border bg-elevated py-3 text-xs font-bold text-ink hover:border-accent flex items-center justify-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export Z-Report CSV
              </button>
              <button
                type="button"
                onClick={() => setShiftClosed(true)}
                className="touch-target w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover flex items-center justify-center gap-2"
              >
                <Lock className="h-4 w-4" />
                {shiftClosed ? 'Shift Closed & Archived' : 'Close Shift & Lock Z-Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      {editingItem && (
        <MenuItemEditorModal
          item={editingItem}
          categories={categories}
          currencySymbol={tenant.currency_symbol}
          onClose={() => setEditingItem(null)}
          onSave={(u) => void handleSaveMenuItem(u)}
        />
      )}
    </div>
  );
}
