import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Coffee, Rocket } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { hashPinSha256 } from '@/lib/crypto';
import type { Tenant } from '@/types/pos';

export function OnboardingPage() {
  const navigate = useNavigate();
  const { setTenant, staffList, setStaffList, setActiveStaff, setPinLocked } = useAuthStore();

  const [truckName, setTruckName] = useState('');
  const [address, setAddress] = useState('');
  const [upiVpa, setUpiVpa] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [taxRate, setTaxRate] = useState(5);
  const [ownerName, setOwnerName] = useState('');
  const [ownerPin, setOwnerPin] = useState('1111');
  const [launching, setLaunching] = useState(false);

  const slug =
    truckName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'my-food-truck';

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!truckName.trim() || ownerPin.length !== 4) return;
    setLaunching(true);
    try {
      const newTenant: Tenant = {
        id: crypto.randomUUID(),
        name: truckName.trim(),
        slug,
        logo_url: null,
        currency: 'INR',
        currency_symbol: '₹',
        gst_number: gstNumber.trim() || null,
        tax_rate_percent: taxRate,
        upi_vpa: upiVpa.trim() || null,
        address_note: address.trim() || null,
        qr_ordering_enabled: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      const pinHash = await hashPinSha256(ownerPin);
      const ownerProfile = {
        id: crypto.randomUUID(),
        tenant_id: newTenant.id,
        full_name: ownerName.trim() || 'Truck Owner',
        role: 'owner' as const,
        pin_code_hash: pinHash,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setTenant(newTenant);
      setStaffList([ownerProfile, ...staffList]);
      setActiveStaff(ownerProfile);
      setPinLocked(false);
      navigate('/pos');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-4">
      <form
        onSubmit={(e) => void handleLaunch(e)}
        className="glass-panel w-full max-w-xl rounded-3xl p-6 sm:p-8 space-y-6"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30">
            <Coffee className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-accent">
              <Rocket className="h-3.5 w-3.5" />
              CafeCo SaaS Onboarding
            </div>
            <h1 className="text-xl font-black tracking-tight">Launch Your Food Truck POS</h1>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs text-ink-muted mb-1">Food Truck / Brand Name</label>
            <input
              type="text"
              required
              value={truckName}
              onChange={(e) => setTruckName(e.target.value)}
              placeholder="e.g., Midnight Smash & Brew"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              QR Menu URL: <span className="font-mono text-accent">/menu/{slug}</span>
            </p>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs text-ink-muted mb-1">Truck Bay / Location Note</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="e.g., HSR Layout Sector 2, Food Truck Park"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">UPI VPA (for QR Checkout)</label>
            <input
              type="text"
              value={upiVpa}
              onChange={(e) => setUpiVpa(e.target.value)}
              placeholder="truck@okaxis"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm font-mono text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">GSTIN (Optional)</label>
            <input
              type="text"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value)}
              placeholder="29AABCC1234D1Z5"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm font-mono text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Owner Name</label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Your Name"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs text-ink-muted mb-1">Owner PIN</label>
              <input
                type="password"
                required
                maxLength={4}
                pattern="\d{4}"
                value={ownerPin}
                onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-mono text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">GST %</label>
              <input
                type="number"
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-bold text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Includes POS Terminal, Live KDS, QR Menu, Token TV Board &amp; Offline IndexedDB Sync.
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/pos')}
            className="touch-target rounded-xl border border-white/15 bg-elevated px-4 text-xs font-bold text-ink-muted hover:text-ink"
          >
            Back
          </button>
          <button
            type="submit"
            disabled={launching}
            className="touch-target flex-1 rounded-xl bg-accent py-3.5 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover flex items-center justify-center gap-2"
          >
            Launch POS Terminal
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
