import { describe, expect, it, beforeEach } from 'vitest';
import { useCart } from '@/hooks/useCart';
import { DEMO_MENU_ITEMS } from '@/lib/demoData';
import { hashPinSha256 } from '@/lib/crypto';
import { usePromoStore } from '@/features/admin/promoStore';

describe('Cafyco Core POS Logic', () => {
  beforeEach(() => {
    useCart.getState().clearCart();
  });

  it('adds items with modifiers and computes GST accurately', () => {
    const item = DEMO_MENU_ITEMS[2]; // Cold Coffee: 180
    useCart.getState().addItem(
      item,
      [{ id: 'opt-milk-oat', name: 'Oat Milk', price_delta: 45 }],
      2,
      'Less ice'
    );

    const totals = useCart.getState().getTotals(5);
    expect(totals.itemCount).toBe(2);
    expect(totals.subtotal).toBe(450); // (180 + 45) * 2
    expect(totals.taxAmount).toBe(22.5); // 5% of 450
    expect(totals.totalAmount).toBe(472.5);
  });

  it('holds and recalls parked bills cleanly', () => {
    const burger = DEMO_MENU_ITEMS[0];
    useCart.getState().addItem(burger, [], 1, '');
    expect(useCart.getState().items.length).toBe(1);

    useCart.getState().holdCurrentBill();
    expect(useCart.getState().items.length).toBe(0);
    expect(useCart.getState().heldBills.length).toBe(1);

    const heldId = useCart.getState().heldBills[0].id;
    useCart.getState().recallHeldBill(heldId);
    expect(useCart.getState().items.length).toBe(1);
    expect(useCart.getState().heldBills.length).toBe(0);
  });

  it('hashes staff PINs deterministically with SHA-256', async () => {
    const hash = await hashPinSha256('1111');
    expect(hash).toBe('0ffe1abd1a08215353c233d6e009613e95eec4253832a761af28ff37ac5a150c');
  });

  it('validates and computes promo code discounts', () => {
    const res = usePromoStore.getState().applyCode('TRUCK10', 400);
    expect(res.error).toBeUndefined();
    expect(res.discount).toBe(40);

    const invalid = usePromoStore.getState().applyCode('TRUCK10', 100);
    expect(invalid.discount).toBe(0);
    expect(invalid.error).toBeDefined();
  });
});
