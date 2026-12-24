import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Check, MapPin, Plus, Truck, X } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_FLEET } from '@/lib/phase5FleetData';

interface FleetSwitcherModalProps {
  onClose: () => void;
}

export function FleetSwitcherModal({ onClose }: FleetSwitcherModalProps) {
  const navigate = useNavigate();
  const { tenant, setTenant } = useAuthStore();

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl">
        <div className="flex items-center justify-between border-b border-border p-5">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-accent" />
            <div>
              <h3 className="text-base font-bold text-ink">Switch Food Truck</h3>
              <p className="text-xs text-ink-muted">Multi-Tenant Fleet Selector</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex items-center justify-center rounded-xl bg-elevated text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-2.5">
          {DEMO_FLEET.map((truck) => {
            const active = truck.id === tenant.id;
            return (
              <button
                key={truck.id}
                type="button"
                onClick={() => {
                  setTenant(truck);
                  onClose();
                }}
                className={`touch-target w-full flex items-center justify-between rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-accent bg-accent/15'
                    : 'border-border bg-elevated/60 hover:border-ink/25'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-ink">{truck.name}</div>
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
                    <MapPin className="h-3 w-3" />
                    {truck.address_note}
                  </div>
                  <div className="mt-1 text-[11px] font-mono text-accent">
                    UPI: {truck.upi_vpa}
                  </div>
                </div>
                {active && (
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/onboarding');
            }}
            className="touch-target mt-2 w-full flex items-center justify-center gap-1.5 rounded-2xl border border-dashed border-accent/50 bg-accent/10 py-3 text-xs font-bold text-accent hover:bg-accent hover:text-white transition"
          >
            <Plus className="h-4 w-4" />
            Launch New Food Truck
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
