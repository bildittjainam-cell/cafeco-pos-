import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, Coffee, Leaf, Minus, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useTenant } from '@/hooks/useTenant';
import { useCart } from '@/hooks/useCart';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useRealtimeOrders } from '@/hooks/useRealtimeOrders';
import type { MenuItemWithModifiers, SelectedModifier } from '@/types/pos';
import { ModifierModal } from '@/features/pos/ModifierModal';

export function QrMenuPage() {
  const { tenantSlug } = useParams<{ tenantSlug: string }>();
  const { tenant, categories, menuItems, fromSupabase } = useTenant(tenantSlug);
  const {
    items: cartItems,
    addItem,
    updateQuantity,
    clearCart,
    getTotals,
  } = useCart();
  const { submitOrder } = useOfflineSync(tenant.id);
  const { orders } = useRealtimeOrders(tenant.id, false);

  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [vegOnly, setVegOnly] = useState(false);
  const [modifierItem, setModifierItem] = useState<MenuItemWithModifiers | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [isPlacing, setIsPlacing] = useState(false);
  const [trackedOrderId, setTrackedOrderId] = useState<string | null>(null);

  const trackedOrder = useMemo(
    () => orders.find((o) => o.id === trackedOrderId) ?? null,
    [orders, trackedOrderId]
  );

  const visibleItems = useMemo(() => {
    return menuItems.filter((item) => {
      const catOk = selectedCat === 'all' || item.category_id === selectedCat;
      const vegOk = !vegOnly || item.is_veg;
      return catOk && vegOk;
    });
  }, [menuItems, selectedCat, vegOnly]);

  const { itemCount, subtotal, taxAmount, totalAmount } = getTotals(tenant.tax_rate_percent);

  const handleAddTap = (item: MenuItemWithModifiers) => {
    if (!item.is_available) return;
    if (item.modifier_groups.length > 0) {
      setModifierItem(item);
    } else {
      addItem(item, [], 1, '');
    }
  };

  const handleConfirmMods = (mods: SelectedModifier[], qty: number, notes: string) => {
    if (!modifierItem) return;
    addItem(modifierItem, mods, qty, notes);
    setModifierItem(null);
  };

  const handlePlaceQrOrder = async () => {
    if (cartItems.length === 0) return;
    setIsPlacing(true);
    try {
      const { order } = await submitOrder(
        {
          tenant_id: tenant.id,
          source: 'qr',
          order_type: 'takeaway',
          table_label: 'QR Window Pickup',
          payment_method: 'upi',
          payment_status: 'paid',
          split_details: null,
          discount_amount: 0,
          customer_phone: whatsappPhone || null,
          notes: null,
          created_by: null,
          subtotal,
          tax_amount: taxAmount,
          total_amount: totalAmount,
          items: cartItems.map((c) => ({
            menu_item_id: c.menuItem.id,
            item_name_snapshot: c.menuItem.name,
            unit_price: c.unitPrice,
            quantity: c.quantity,
            selected_modifiers_json: c.selectedModifiers,
            modifier_option_ids: c.selectedModifiers.map((m) => m.id),
            line_total: c.lineTotal,
            kitchen_notes: c.kitchenNotes || null,
          })),
        },
        fromSupabase
      );
      setTrackedOrderId(order.id);
      setCartOpen(false);
      clearCart();
    } finally {
      setIsPlacing(false);
    }
  };

  // Live Order Token Tracker View
  if (trackedOrder) {
    const steps = ['pending', 'preparing', 'ready', 'completed'] as const;
    const currentIdx = Math.max(0, steps.indexOf(trackedOrder.status as (typeof steps)[number]));

    return (
      <div className="mx-auto max-w-md px-4 py-8">
        <div className="glass-panel rounded-3xl p-6 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
            <Sparkles className="h-3.5 w-3.5" />
            Live Truck Order Tracker
          </div>
          <h2 className="mt-4 text-5xl font-black tracking-tight text-ink">
            #{String(trackedOrder.token_number).padStart(2, '0')}
          </h2>
          <p className="mt-2 text-sm font-semibold capitalize text-emerald-400">
            Status: {trackedOrder.status}
          </p>
          <p className="text-xs text-ink-muted mt-1">{trackedOrder.order_number}</p>

          {/* Progress Steps */}
          <div className="mt-6 grid grid-cols-4 gap-2 text-[11px] font-semibold">
            {steps.map((st, idx) => (
              <div key={st} className="flex flex-col items-center gap-1.5">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ${
                    idx <= currentIdx
                      ? 'border-emerald-400 bg-emerald-500 text-black'
                      : 'border-white/15 bg-elevated text-ink-muted'
                  }`}
                >
                  {idx <= currentIdx ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </div>
                <span className={idx <= currentIdx ? 'text-ink capitalize' : 'text-ink-muted capitalize'}>
                  {st}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-elevated/60 p-4 text-left space-y-2">
            {trackedOrder.order_items.map((item) => (
              <div key={item.id} className="flex justify-between text-xs">
                <span className="text-ink font-medium">
                  {item.quantity}× {item.item_name_snapshot}
                </span>
                <span className="text-ink-muted">
                  {tenant.currency_symbol}
                  {Number(item.line_total).toFixed(0)}
                </span>
              </div>
            ))}
            <div className="border-t border-white/10 pt-2 flex justify-between text-sm font-bold text-ink">
              <span>Total Paid</span>
              <span>
                {tenant.currency_symbol}
                {Number(trackedOrder.total_amount).toFixed(2)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setTrackedOrderId(null)}
            className="touch-target mt-6 w-full rounded-xl border border-white/15 bg-elevated py-3 text-xs font-bold text-ink hover:border-accent"
          >
            Order More Items
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-5 pb-28">
      {/* Truck Header */}
      <div className="glass-panel rounded-2xl p-4 mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-white">
            <Coffee className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-base font-bold text-ink">{tenant.name}</h1>
            <p className="text-xs text-ink-muted">
              {tenant.address_note ?? 'Scan & Order • Counter Pickup'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setVegOnly((v) => !v)}
          className={`touch-target flex items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
            vegOnly
              ? 'border-emerald-400 bg-emerald-500/15 text-emerald-400'
              : 'border-white/10 bg-elevated text-ink-muted'
          }`}
        >
          <Leaf className="h-4 w-4" />
          Veg Only
        </button>
      </div>

      {/* Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 no-scrollbar">
        <button
          type="button"
          onClick={() => setSelectedCat('all')}
          className={`touch-target rounded-full px-4 text-xs font-bold whitespace-nowrap ${
            selectedCat === 'all' ? 'bg-accent text-white' : 'bg-surface text-ink-muted'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.id)}
            className={`touch-target rounded-full px-4 text-xs font-bold whitespace-nowrap ${
              selectedCat === cat.id ? 'bg-accent text-white' : 'bg-surface text-ink-muted'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Mobile-First Item List */}
      <div className="space-y-3">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border border-white/10 bg-surface p-3.5 flex items-center gap-3.5 ${
              !item.is_available ? 'opacity-45' : ''
            }`}
          >
            {item.image_url && (
              <img
                src={item.image_url}
                alt={item.name}
                className="h-20 w-20 rounded-xl object-cover shrink-0"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-3 w-3 rounded-sm border flex items-center justify-center shrink-0 ${
                    item.is_veg ? 'border-emerald-400' : 'border-rose-500'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      item.is_veg ? 'bg-emerald-400' : 'bg-rose-500'
                    }`}
                  />
                </span>
                <h3 className="text-sm font-bold text-ink truncate">{item.name}</h3>
              </div>
              {item.description && (
                <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">{item.description}</p>
              )}
              <div className="mt-2 flex items-center justify-between">
                <span className="text-sm font-extrabold text-accent">
                  {tenant.currency_symbol}
                  {Number(item.base_price).toFixed(0)}
                </span>
                <button
                  type="button"
                  disabled={!item.is_available}
                  onClick={() => handleAddTap(item)}
                  className="touch-target rounded-xl bg-accent/15 border border-accent/40 px-4 py-2 text-xs font-bold text-accent hover:bg-accent hover:text-white disabled:opacity-40 transition"
                >
                  {item.is_available ? '+ Add' : 'Sold Out'}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Sticky Bottom Cart Bar */}
      {itemCount > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-40 mx-auto max-w-2xl">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="touch-target w-full rounded-2xl bg-accent px-5 py-4 text-white shadow-2xl shadow-accent/40 flex items-center justify-between"
          >
            <span className="flex items-center gap-2 text-sm font-bold">
              <ShoppingBag className="h-5 w-5" />
              {itemCount} Items in Cart
            </span>
            <span className="text-sm font-black">
              View & Pay {tenant.currency_symbol}
              {totalAmount.toFixed(0)} →
            </span>
          </button>
        </div>
      )}

      {/* QR Checkout Sheet */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm">
          <div className="glass-panel w-full max-w-lg rounded-t-3xl p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-ink">Your Pickup Order</h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="text-xs font-semibold text-ink-muted hover:text-ink"
              >
                Close
              </button>
            </div>

            <div className="space-y-2">
              {cartItems.map((ci) => (
                <div
                  key={ci.cartItemId}
                  className="flex items-center justify-between rounded-xl bg-elevated/60 p-3"
                >
                  <div>
                    <div className="text-xs font-bold text-ink">{ci.menuItem.name}</div>
                    {ci.selectedModifiers.length > 0 && (
                      <div className="text-[11px] text-ink-muted">
                        {ci.selectedModifiers.map((m) => m.name).join(', ')}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateQuantity(ci.cartItemId, -1)}
                      className="h-8 w-8 rounded-lg bg-surface flex items-center justify-center"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="text-xs font-bold w-4 text-center">{ci.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(ci.cartItemId, 1)}
                      className="h-8 w-8 rounded-lg bg-surface flex items-center justify-center"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Optional WhatsApp Phone */}
            <div>
              <label className="block text-xs text-ink-muted mb-1">
                WhatsApp Number (for ready alert)
              </label>
              <input
                type="tel"
                value={whatsappPhone}
                onChange={(e) => setWhatsappPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
                className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink"
              />
            </div>

            {tenant.upi_vpa && (
              <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-elevated/50 p-3">
                <div className="rounded-xl bg-white p-2">
                  <QRCodeSVG
                    value={`upi://pay?pa=${encodeURIComponent(tenant.upi_vpa)}&pn=${encodeURIComponent(
                      tenant.name
                    )}&am=${totalAmount.toFixed(2)}&cu=${tenant.currency}`}
                    size={72}
                  />
                </div>
                <div className="text-xs">
                  <div className="font-bold text-ink">Instant UPI Pay</div>
                  <div className="text-ink-muted mt-0.5">
                    Subtotal {tenant.currency_symbol}
                    {subtotal.toFixed(0)} + GST {tenant.currency_symbol}
                    {taxAmount.toFixed(0)}
                  </div>
                  <div className="text-accent font-black text-sm mt-1">
                    Pay {tenant.currency_symbol}
                    {totalAmount.toFixed(2)}
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={isPlacing}
              onClick={() => void handlePlaceQrOrder()}
              className="touch-target w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25"
            >
              {isPlacing ? 'Sending to Truck Kitchen...' : 'Place Order & Get Token'}
            </button>
          </div>
        </div>
      )}

      {modifierItem && (
        <ModifierModal
          item={modifierItem}
          currencySymbol={tenant.currency_symbol}
          onClose={() => setModifierItem(null)}
          onConfirm={handleConfirmMods}
        />
      )}
    </div>
  );
}
