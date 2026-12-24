import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Session, User } from '@supabase/supabase-js';
import type { StaffProfile, Tenant } from '@/types/pos';
import { DEMO_STAFF, DEMO_TENANT } from '@/lib/demoData';
import { hashPinSha256 } from '@/lib/crypto';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  tenant: Tenant;
  staffList: StaffProfile[];
  activeStaff: StaffProfile | null;
  isPinLocked: boolean;
  isLoading: boolean;
  isDemoMode: boolean;
  setSession: (session: Session | null) => void;
  setTenant: (tenant: Tenant) => void;
  setStaffList: (staff: StaffProfile[]) => void;
  setActiveStaff: (staff: StaffProfile | null) => void;
  setPinLocked: (locked: boolean) => void;
  setLoading: (isLoading: boolean) => void;
  setDemoMode: (isDemoMode: boolean) => void;
  verifyAndSwitchStaff: (staffId: string, pin: string) => Promise<boolean>;
  lockTerminal: () => void;
  reset: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      user: null,
      tenant: DEMO_TENANT,
      staffList: DEMO_STAFF,
      activeStaff: DEMO_STAFF[1], // Default to Aarav Mehta (Cashier)
      isPinLocked: true,
      isLoading: false,
      isDemoMode: true,

      setSession: (session) =>
        set({
          session,
          user: session?.user ?? null,
        }),
      setTenant: (tenant) => set({ tenant }),
      setStaffList: (staffList) => set({ staffList }),
      setActiveStaff: (activeStaff) => set({ activeStaff }),
      setPinLocked: (isPinLocked) => set({ isPinLocked }),
      setLoading: (isLoading) => set({ isLoading }),
      setDemoMode: (isDemoMode) => set({ isDemoMode }),

      verifyAndSwitchStaff: async (staffId, pin) => {
        const staff = get().staffList.find((s) => s.id === staffId && s.is_active);
        if (!staff) return false;

        if (!get().isDemoMode && isSupabaseConfigured && get().session) {
          const { data, error } = await supabase.rpc('verify_staff_pin', {
            p_staff_id: staffId,
            p_pin: pin,
          });
          if (!error && data === true) {
            set({ activeStaff: staff, isPinLocked: false });
            return true;
          }
          return false;
        }

        const hash = await hashPinSha256(pin);
        if (hash === staff.pin_code_hash) {
          set({ activeStaff: staff, isPinLocked: false });
          return true;
        }
        return false;
      },

      lockTerminal: () => set({ isPinLocked: true }),

      reset: () =>
        set({
          session: null,
          user: null,
          activeStaff: null,
          isPinLocked: true,
          isLoading: false,
        }),
    }),
    {
      name: 'cafyco-auth-storage',
      partialize: (state) => ({
        activeStaff: state.activeStaff,
      }),
    }
  )
);
