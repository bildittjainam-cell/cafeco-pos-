import { useMemo, useState } from 'react';
import {
  Banknote,
  CreditCard,
  Minus,
  PauseCircle,
  Plus,
  QrCode,
  Search,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Trash2,
  Truck,
  UtensilsCrossed,
} from 'lucide-react';
import { useTenant } from '@/hooks/useTenant';
import { useCart } from '@/hooks/useCart';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import type { MenuItemWithModifiers, OrderWithItems, PaymentMethod, SelectedModifier } from '@/types/pos';
import { ModifierModal } from './ModifierModal';
import { CheckoutModal } from './CheckoutModal';
import { ThermalReceipt } from '@/components/ThermalReceipt';
import { usePromoStore } from '@/features/admin/promoStore';

export function PosTerminal() {
  const { activeStaff } = useAuthStore();
  const { tenant, categories, menuItems, fromSupabase } = useTenant();
  const {
    items: cartItems,
    heldBills,
    orderType,
    tableLabel,
    orderNotes,
    setOrderType,
    setTableLabel,
    setDiscountAmount,
    setOrderNotes,
    addItem,
    updateQuantity,
    clearCart,
    holdCurrentBill,
    recallHeldBill,
    getTotals,
  } = useCart();

  const { submitOrder } = useOfflineSync(tenant.id);
  const { applyCode } = usePromoStore();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'menu' | 'cart'>('menu');
  const [modifierItem, setModifierItem] = useState<MenuItemWithModifiers | null>(null);
  const [quickMethod, setQuickMethod] = useState<PaymentMethod>('upi');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderWithItems | null>(null);

  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category_id === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.sku?.toLowerCase().includes(q) ?? false);
      return matchesCat && matchesSearch;
    });
  }, [menuItems, selectedCategory, searchQuery]);

  const { itemCount, subtotal, discount, taxAmount, totalAmount } = getTotals(
    tenant.tax_rate_percent
  );

  const handleItemTap = (item: MenuItemWithModifiers) => {
    if (!item.is_available) return;
    if (item.modifier_groups.length > 0) {
      setModifierItem(item);
    } else {
      addItem(item, [], 1, '');
    }
  };

  const handleConfirmModifiers = (
    mods: SelectedModifier[],
    qty: number,
    notes: string
  ) => {
    if (!modifierItem) return;
    addItem(modifierItem, mods, qty, notes);
    setModifierItem(null);
  };

  const handleConfirmPayment = async (
    method: PaymentMethod,
    splitDetails: { cash?: number; upi?: number; card?: number } | null,
    customerPhone: string
  ) => {
    if (cartItems.length === 0) return;
    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const { order } = await submitOrder(
        {
          tenant_id: tenant.id,
          source: 'pos',
          order_type: orderType,
          table_label: orderType === 'dine_in' ? tableLabel : 'Counter',
          payment_method: method,
          payment_status: 'paid',
          split_details: splitDetails,
          discount_amount: discount,
          customer_phone: customerPhone || null,
          notes: orderNotes || null,
          created_by: activeStaff?.id ?? null,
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
      setCompletedOrder(order);
      clearCart();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit order');
      setCheckoutOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-4">
      {/* Mobile Tab Switcher */}
      <div className="mb-3 grid grid-cols-2 gap-2 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileTab('menu')}
          className={`touch-target rounded-xl text-sm font-bold transition ${
            mobileTab === 'menu' ? 'bg-accent text-white' : 'bg-surface text-ink-muted'
          }`}
        >
          Menu Items
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('cart')}
          className={`touch-target flex items-center justify-center gap-2 rounded-xl text-sm font-bold transition ${
            mobileTab === 'cart' ? 'bg-accent text-white' : 'bg-surface text-ink-muted'
          }`}
        >
          <ShoppingCart className="h-4 w-4" />
          Active Bill ({itemCount})
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-5 items-start">
        {/* LEFT: Menu Catalog */}
        <section className={`${mobileTab === 'menu' ? 'block' : 'hidden lg:block'} space-y-4`}>
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 rounded-xl bg-surface p-1 border border-border">
              {(
                [
                  { type: 'takeaway', label: 'Takeaway', icon: ShoppingBag },
                  { type: 'dine_in', label: 'Dine-In', icon: UtensilsCrossed },
                  { type: 'delivery', label: 'Delivery', icon: Truck },
                ] as const
              ).map(({ type, label, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setOrderType(type)}
                  className={`touch-target inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                    orderType === type
                      ? 'bg-accent text-white shadow-sm'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </button>
              ))}
            </div>

            {orderType === 'dine_in' && (
              <select
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                className="touch-target rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
              >
                {['Window', 'Patio T-01', 'Patio T-02', 'Patio T-03', 'Patio T-04'].map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search burgers, coffee, SKU..."
                className="touch-target w-full rounded-xl border border-border bg-surface pl-10 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {/* Category Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`touch-target rounded-full border px-5 text-xs font-bold whitespace-nowrap transition ${
                selectedCategory === 'all'
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink-muted hover:text-ink'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`touch-target rounded-full border px-5 text-xs font-bold whitespace-nowrap transition ${
                  selectedCategory === cat.id
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Menu Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                onClick={() => handleItemTap(item)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleItemTap(item)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left transition-all ${
                  item.is_available
                    ? 'cursor-pointer hover:border-accent/60 active:scale-[0.97]'
                    : 'opacity-45 cursor-not-allowed'
                }`}
              >
                <div className="relative h-32 w-full overflow-hidden bg-elevated">
                  {item.image_url ? (
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-ink-muted">
                      No Photo
                    </div>
                  )}

                  {/* Veg / Non-Veg Dot */}
                  <span
                    className={`absolute left-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-md bg-surface/95 border ${
                      item.is_veg ? 'border-success' : 'border-danger'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        item.is_veg ? 'bg-success' : 'bg-danger'
                      }`}
                    />
                  </span>

                  {/* Modifier Icon */}
                  {item.modifier_groups.length > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (item.is_available) setModifierItem(item);
                      }}
                      title="Customize modifiers"
                      className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-ink/40 text-ink backdrop-blur hover:bg-accent hover:text-white transition"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {!item.is_available && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                      <span className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                        Sold Out
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <h3 className="text-sm font-bold leading-snug text-ink line-clamp-2">
                    {item.name}
                  </h3>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm font-extrabold text-accent">
                      {tenant.currency_symbol}
                      {Number(item.base_price).toFixed(0)}
                    </span>
                    <span className="text-[10px] font-medium text-ink-muted">
                      {item.kds_station}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* RIGHT: Active Bill / Cart */}
        <aside
          className={`${
            mobileTab === 'cart' ? 'block' : 'hidden lg:block'
          } glass-panel sticky top-20 rounded-2xl p-4 flex flex-col max-h-[calc(100vh-6.5rem)]`}
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-base font-bold text-ink">Active Bill</h2>
              <p className="text-xs text-ink-muted capitalize">
                {orderType.replace('_', '-')}
                {orderType === 'dine_in' ? ` • ${tableLabel}` : ' • Counter'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">
                {itemCount} Items
              </span>
              {cartItems.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  title="Clear cart"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-elevated text-ink-muted hover:text-danger transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto py-3 space-y-2.5 min-h-[180px]">
            {cartItems.length === 0 ? (
              <div className="flex h-44 flex-col items-center justify-center text-center text-ink-muted">
                <ShoppingCart className="h-8 w-8 mb-2 opacity-40" />
                <p className="text-xs font-medium">Tap menu items to start an order</p>
              </div>
            ) : (
              cartItems.map((ci) => (
                <div
                  key={ci.cartItemId}
                  className="rounded-xl border border-border bg-elevated/60 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-ink truncate">{ci.menuItem.name}</div>
                    {ci.selectedModifiers.length > 0 && (
                      <div className="text-[11px] text-ink-muted truncate">
                        {ci.selectedModifiers.map((m) => m.name).join(', ')}
                      </div>
                    )}
                    {ci.kitchenNotes && (
                      <div className="text-[11px] italic text-accent truncate">
                        “{ci.kitchenNotes}”
                      </div>
                    )}
                    <div className="mt-1 text-xs font-semibold text-accent">
                      {tenant.currency_symbol}
                      {ci.lineTotal.toFixed(0)}
                    </div>
                  </div>

                  <div className="flex items-center rounded-lg border border-border bg-surface">
                    <button
                      type="button"
                      onClick={() => updateQuantity(ci.cartItemId, -1)}
                      className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">{ci.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(ci.cartItemId, 1)}
                      className="flex h-9 w-9 items-center justify-center text-ink-muted hover:text-ink"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Notes + Promo Code */}
          <div className="border-t border-border pt-3 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Order note..."
                className="rounded-xl border border-border bg-elevated px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
              />
              <div className="flex gap-1">
                <input
                  type="text"
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  placeholder="Promo (TRUCK10)"
                  className="w-full min-w-0 rounded-xl border border-border bg-elevated px-2.5 py-2 text-xs font-mono text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = applyCode(promoCodeInput, subtotal);
                    if (res.error) {
                      setPromoFeedback(res.error);
                    } else {
                      setDiscountAmount(res.discount);
                      setPromoFeedback(`Applied -${tenant.currency_symbol}${res.discount}`);
                    }
                  }}
                  className="rounded-xl bg-elevated border border-border px-2.5 text-[11px] font-bold text-accent hover:border-accent"
                >
                  Apply
                </button>
              </div>
            </div>
            {promoFeedback && (
              <div className="text-[11px] font-semibold text-accent">{promoFeedback}</div>
            )}
            {submitError && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-[11px] font-semibold text-rose-300">
                {submitError}
              </div>
            )}

            {/* Totals */}
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-ink-muted">
                <span>Subtotal</span>
                <span>
                  {tenant.currency_symbol}
                  {subtotal.toFixed(2)}
                </span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-success">
                  <span>Discount</span>
                  <span>
                    -{tenant.currency_symbol}
                    {discount.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-ink-muted">
                <span>GST ({tenant.tax_rate_percent}%)</span>
                <span>
                  {tenant.currency_symbol}
                  {taxAmount.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-2 text-base font-black text-ink">
                <span>Grand Total</span>
                <span>
                  {tenant.currency_symbol}
                  {totalAmount.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Quick Payment Method Selector */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'cash', label: 'Cash', icon: Banknote },
                  { id: 'upi', label: 'UPI', icon: QrCode },
                  { id: 'card', label: 'Card', icon: CreditCard },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setQuickMethod(id)}
                  className={`touch-target flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold transition ${
                    quickMethod === id
                      ? 'border-accent bg-accent/15 text-accent'
                      : 'border-border bg-elevated text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-[120px_1fr] gap-2">
              <button
                type="button"
                disabled={cartItems.length === 0}
                onClick={holdCurrentBill}
                className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-border bg-elevated text-xs font-bold text-ink hover:border-accent disabled:opacity-40 transition"
              >
                <PauseCircle className="h-4 w-4" />
                Hold Bill
              </button>
              <button
                type="button"
                disabled={cartItems.length === 0}
                onClick={() => {
                  setCompletedOrder(null);
                  setCheckoutOpen(true);
                }}
                className="touch-target w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover disabled:opacity-40 transition"
              >
                Settle • {tenant.currency_symbol}
                {totalAmount.toFixed(2)}
              </button>
            </div>

            {heldBills.length > 0 && (
              <div className="pt-2 border-t border-border space-y-1.5">
                <div className="text-[11px] font-semibold text-accent">
                  Parked Bills ({heldBills.length}) — Tap to recall
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {heldBills.map((h) => (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => recallHeldBill(h.id)}
                      className="rounded-lg border border-amber-500/40 bg-accent-soft px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/20"
                    >
                      {h.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {modifierItem && (
        <ModifierModal
          item={modifierItem}
          currencySymbol={tenant.currency_symbol}
          onClose={() => setModifierItem(null)}
          onConfirm={handleConfirmModifiers}
        />
      )}

      {checkoutOpen && (
        <CheckoutModal
          tenant={tenant}
          totalAmount={totalAmount}
          initialMethod={quickMethod}
          completedOrder={completedOrder}
          isSubmitting={isSubmitting}
          onClose={() => {
            setCheckoutOpen(false);
            setCompletedOrder(null);
          }}
          onConfirmPayment={handleConfirmPayment}
        />
      )}

      <ThermalReceipt order={completedOrder} tenant={tenant} />
    </div>
  );
}
