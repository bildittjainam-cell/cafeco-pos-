import { create } from 'zustand';

export interface PromoCode {
  id: string;
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  isActive: boolean;
  usageCount: number;
}

interface PromoState {
  promos: PromoCode[];
  addPromo: (promo: Omit<PromoCode, 'id' | 'usageCount'>) => void;
  togglePromo: (id: string) => void;
  applyCode: (code: string, subtotal: number) => { discount: number; error?: string };
}

export const usePromoStore = create<PromoState>((set, get) => ({
  promos: [
    {
      id: 'promo-1',
      code: 'TRUCK10',
      discountType: 'percent',
      discountValue: 10,
      minOrderAmount: 200,
      isActive: true,
      usageCount: 18,
    },
    {
      id: 'promo-2',
      code: 'COFFEE50',
      discountType: 'flat',
      discountValue: 50,
      minOrderAmount: 300,
      isActive: true,
      usageCount: 9,
    },
    {
      id: 'promo-3',
      code: 'HAPPY20',
      discountType: 'percent',
      discountValue: 20,
      minOrderAmount: 500,
      isActive: false,
      usageCount: 4,
    },
  ],

  addPromo: (promo) =>
    set((state) => ({
      promos: [
        {
          ...promo,
          id: `promo-${Date.now()}`,
          code: promo.code.trim().toUpperCase(),
          usageCount: 0,
        },
        ...state.promos,
      ],
    })),

  togglePromo: (id) =>
    set((state) => ({
      promos: state.promos.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p)),
    })),

  applyCode: (rawCode, subtotal) => {
    const code = rawCode.trim().toUpperCase();
    const promo = get().promos.find((p) => p.code === code && p.isActive);
    if (!promo) {
      return { discount: 0, error: 'Invalid or inactive promo code' };
    }
    if (subtotal < promo.minOrderAmount) {
      return {
        discount: 0,
        error: `Min order ${promo.minOrderAmount} required for ${promo.code}`,
      };
    }
    const discount =
      promo.discountType === 'percent'
        ? Number(((subtotal * promo.discountValue) / 100).toFixed(2))
        : Math.min(subtotal, promo.discountValue);
    return { discount };
  },
}));
