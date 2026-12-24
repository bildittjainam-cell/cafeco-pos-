import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, MenuItemWithModifiers, SelectedModifier } from '@/types/pos';

export interface HeldBill {
  id: string;
  label: string;
  items: CartItem[];
  orderType: 'takeaway' | 'dine_in' | 'delivery';
  tableLabel: string;
  orderNotes: string;
  heldAt: string;
}

interface CartState {
  items: CartItem[];
  heldBills: HeldBill[];
  orderType: 'takeaway' | 'dine_in' | 'delivery';
  tableLabel: string;
  discountAmount: number;
  customerPhone: string;
  orderNotes: string;
  setOrderType: (type: 'takeaway' | 'dine_in' | 'delivery') => void;
  setTableLabel: (label: string) => void;
  setDiscountAmount: (amount: number) => void;
  setCustomerPhone: (phone: string) => void;
  setOrderNotes: (notes: string) => void;
  addItem: (
    menuItem: MenuItemWithModifiers,
    selectedModifiers: SelectedModifier[],
    quantity?: number,
    kitchenNotes?: string
  ) => void;
  updateQuantity: (cartItemId: string, delta: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  holdCurrentBill: () => void;
  recallHeldBill: (heldId: string) => void;
  getTotals: (taxRatePercent: number) => {
    itemCount: number;
    subtotal: number;
    discount: number;
    taxAmount: number;
    totalAmount: number;
  };
}

function buildCartItemKey(
  menuItemId: string,
  modifiers: SelectedModifier[],
  notes: string
): string {
  const modIds = modifiers
    .map((m) => m.id)
    .sort()
    .join(',');
  return `${menuItemId}::${modIds}::${notes.trim().toLowerCase()}`;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      heldBills: [],
      orderType: 'takeaway',
      tableLabel: 'Window',
      discountAmount: 0,
      customerPhone: '',
      orderNotes: '',

      setOrderType: (orderType) => set({ orderType }),
      setTableLabel: (tableLabel) => set({ tableLabel }),
      setDiscountAmount: (discountAmount) => set({ discountAmount: Math.max(0, discountAmount) }),
      setCustomerPhone: (customerPhone) => set({ customerPhone }),
      setOrderNotes: (orderNotes) => set({ orderNotes }),

      addItem: (menuItem, selectedModifiers, quantity = 1, kitchenNotes = '') => {
        const modDelta = selectedModifiers.reduce((acc, m) => acc + Number(m.price_delta), 0);
        const unitPrice = Number(menuItem.base_price) + modDelta;
        const cartItemId = buildCartItemKey(menuItem.id, selectedModifiers, kitchenNotes);

        set((state) => {
          const existing = state.items.find((i) => i.cartItemId === cartItemId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.cartItemId === cartItemId
                  ? {
                      ...i,
                      quantity: i.quantity + quantity,
                      lineTotal: Number(((i.quantity + quantity) * i.unitPrice).toFixed(2)),
                    }
                  : i
              ),
            };
          }
          return {
            items: [
              ...state.items,
              {
                cartItemId,
                menuItem,
                quantity,
                selectedModifiers,
                kitchenNotes,
                unitPrice,
                lineTotal: Number((unitPrice * quantity).toFixed(2)),
              },
            ],
          };
        });
      },

      updateQuantity: (cartItemId, delta) => {
        set((state) => ({
          items: state.items
            .map((item) => {
              if (item.cartItemId !== cartItemId) return item;
              const nextQty = item.quantity + delta;
              if (nextQty <= 0) return null;
              return {
                ...item,
                quantity: nextQty,
                lineTotal: Number((nextQty * item.unitPrice).toFixed(2)),
              };
            })
            .filter((i): i is CartItem => i !== null),
        }));
      },

      removeItem: (cartItemId) => {
        set((state) => ({
          items: state.items.filter((i) => i.cartItemId !== cartItemId),
        }));
      },

      clearCart: () =>
        set({
          items: [],
          discountAmount: 0,
          customerPhone: '',
          orderNotes: '',
        }),

      holdCurrentBill: () => {
        const state = get();
        if (state.items.length === 0) return;
        const held: HeldBill = {
          id: `held-${Date.now()}`,
          label:
            state.orderType === 'dine_in'
              ? state.tableLabel
              : `${state.orderType.toUpperCase()} (${state.items.length} items)`,
          items: state.items,
          orderType: state.orderType,
          tableLabel: state.tableLabel,
          orderNotes: state.orderNotes,
          heldAt: new Date().toISOString(),
        };
        set({
          heldBills: [held, ...state.heldBills],
          items: [],
          discountAmount: 0,
          orderNotes: '',
        });
      },

      recallHeldBill: (heldId) => {
        const state = get();
        const target = state.heldBills.find((h) => h.id === heldId);
        if (!target) return;
        set({
          items: target.items,
          orderType: target.orderType,
          tableLabel: target.tableLabel,
          orderNotes: target.orderNotes,
          heldBills: state.heldBills.filter((h) => h.id !== heldId),
        });
      },

      getTotals: (taxRatePercent) => {
        const state = get();
        const itemCount = state.items.reduce((sum, i) => sum + i.quantity, 0);
        const subtotal = Number(
          state.items.reduce((sum, i) => sum + i.lineTotal, 0).toFixed(2)
        );
        const discount = Math.min(subtotal, state.discountAmount);
        const taxable = Math.max(0, subtotal - discount);
        const taxAmount = Number(((taxable * taxRatePercent) / 100).toFixed(2));
        const totalAmount = Number((taxable + taxAmount).toFixed(2));
        return { itemCount, subtotal, discount, taxAmount, totalAmount };
      },
    }),
    {
      name: 'cafyco-cart-storage',
    }
  )
);
