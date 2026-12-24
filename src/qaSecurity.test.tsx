import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_MENU_ITEMS, DEMO_STAFF, DEMO_TENANT } from '@/lib/demoData';
import { PinGate } from '@/features/auth/PinGate';
import { KitchenDisplay } from '@/features/kds/KitchenDisplay';
import { useCart } from '@/hooks/useCart';

function withProviders(ui: React.ReactNode, initialEntries = ['/']) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('QA & Security Regression Suite', () => {
  beforeEach(() => {
    localStorage.clear();
    useCart.getState().clearCart();
    useAuthStore.setState({
      session: null,
      user: null,
      tenant: DEMO_TENANT,
      staffList: DEMO_STAFF,
      activeStaff: DEMO_STAFF[1],
      isPinLocked: true,
      isDemoMode: true,
    });
  });

  it('does not persist isPinLocked in localStorage', async () => {
    const ok = await useAuthStore.getState().verifyAndSwitchStaff(DEMO_STAFF[0].id, '1111');
    expect(ok).toBe(true);
    expect(useAuthStore.getState().isPinLocked).toBe(false);

    const persisted = localStorage.getItem('cafyco-auth-storage') ?? '';
    expect(persisted).not.toContain('isPinLocked');
  });

  it('hides demo PIN hints in PinGate when isDemoMode is false', () => {
    useAuthStore.setState({ isDemoMode: false });
    withProviders(<PinGate />);
    expect(screen.queryByText(/Demo PINs:/i)).toBeNull();
  });

  it('shows demo PIN hints in PinGate when isDemoMode is true', () => {
    useAuthStore.setState({ isDemoMode: true });
    withProviders(<PinGate />);
    expect(screen.getByText(/Demo PINs:/i)).toBeTruthy();
  });

  it('filters KDS orders by selected station', () => {
    withProviders(<KitchenDisplay />);
    const baristaBtn = screen.getByRole('button', { name: 'Barista Bar' });
    fireEvent.click(baristaBtn);
    expect(baristaBtn.className).toContain('bg-accent');
  });

  it('clamps cart discounts and removes items when quantity reaches zero', () => {
    const item = DEMO_MENU_ITEMS[0]; // 260
    useCart.getState().addItem(item, [], 1, '');
    useCart.getState().setDiscountAmount(-50);
    expect(useCart.getState().discountAmount).toBe(0);

    useCart.getState().setDiscountAmount(9999);
    const totals = useCart.getState().getTotals(5);
    expect(totals.discount).toBe(totals.subtotal);
    expect(totals.totalAmount).toBe(0);

    const cartId = useCart.getState().items[0].cartItemId;
    useCart.getState().updateQuantity(cartId, -1);
    expect(useCart.getState().items.length).toBe(0);
  });
});
