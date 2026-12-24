import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Coffee, Rocket } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { hashPinSha256 } from '@/lib/crypto';
import type { Tenant } from '@/types/pos';
import { TruckBadge3D } from './TruckBadge3D';

type PlanTier = 'starter' | 'pro' | 'fleet';

export function OnboardingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialPlan = (searchParams.get('plan') as PlanTier) || 'pro';

  const { setTenant, setStaffList, setActiveStaff, setPinLocked } = useAuthStore();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [planTier, setPlanTier] = useState<PlanTier>(
    ['starter', 'pro', 'fleet'].includes(initialPlan) ? initialPlan : 'pro'
  );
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
        qr_ordering_enabled: planTier !== 'starter',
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
      setStaffList([ownerProfile]);
      setActiveStaff(ownerProfile);
      setPinLocked(false);
      navigate('/pos');
    } finally {
      setLaunching(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Cafyco
          </Link>
          <div className="flex items-center gap-1.5 font-mono text-xs text-ink-muted">
            Step {step} of 3
          </div>
        </div>

        <form
          onSubmit={(e) => void handleLaunch(e)}
          className="rounded-2xl border border-border bg-surface p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-accent">
                <Rocket className="h-3.5 w-3.5" />
                Cafyco Workspace Provisioning
              </div>
              <h1 className="text-xl font-bold tracking-tight text-ink">
                Launch Your Food Truck POS
              </h1>
            </div>
          </div>

          {/* Stepper Bar */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { n: 1, label: '1. Brand & 3D Badge' },
              { n: 2, label: '2. Tax, UPI & Plan' },
              { n: 3, label: '3. Owner PIN' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n as 1 | 2 | 3)}
                className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                  step === s.n
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-elevated text-ink-muted hover:text-ink'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* Live 3D Truck Badge Preview */}
          <TruckBadge3D brandName={truckName} />

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Food Truck / Brand Name
                </label>
                <input
                  type="text"
                  required
                  value={truckName}
                  onChange={(e) => setTruckName(e.target.value)}
                  placeholder="e.g., Midnight Smash & Brew"
                  className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-ink-muted">
                  QR Menu URL: <span className="font-mono text-accent">/menu/{slug}</span>
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-muted">
                  Truck Bay / Location Note
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g., HSR Layout Sector 2, Food Truck Park"
                  className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="touch-target flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-semibold text-white hover:bg-accent-hover transition"
              >
                Continue to Plan &amp; Payments <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
                  Subscription Plan
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['starter', 'pro', 'fleet'] as PlanTier[]).map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPlanTier(tier)}
                      className={`rounded-xl border p-3 text-left transition ${
                        planTier === tier
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-border bg-elevated text-ink-muted hover:text-ink'
                      }`}
                    >
                      <p className="text-xs font-bold uppercase">{tier}</p>
                      <p className="mt-0.5 font-mono text-[11px]">
                        {tier === 'starter' ? '1 Truck' : tier === 'pro' ? 'KDS + QR' : 'Multi-Truck'}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    UPI VPA (for QR Checkout)
                  </label>
                  <input
                    type="text"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    placeholder="truck@okaxis"
                    className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value)}
                    placeholder="29AABCC1234D1Z5"
                    className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Default GST / Tax %
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={28}
                    step={0.5}
                    value={taxRate}
                    onChange={(e) => setTaxRate(Number(e.target.value))}
                    className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="touch-target rounded-xl border border-border bg-elevated px-4 py-3 text-sm font-semibold text-ink"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-semibold text-white hover:bg-accent-hover transition"
                >
                  Continue to Owner PIN <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Owner Name
                  </label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink-muted">
                    Owner 4-Digit PIN
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={ownerPin}
                    onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1111"
                    className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 font-mono text-sm text-ink focus:border-accent focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-canvas p-4 text-xs text-ink-muted space-y-1">
                <p className="font-semibold text-ink">Ready to provision workspace</p>
                <p>
                  Truck: <span className="font-semibold text-ink">{truckName || 'Unnamed Truck'}</span>{' '}
                  · Plan: <span className="font-mono uppercase text-accent">{planTier}</span>
                </p>
                <p>
                  QR Menu: <span className="font-mono text-accent">/menu/{slug}</span>
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="touch-target rounded-xl border border-border bg-elevated px-4 py-3 text-sm font-semibold text-ink"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={launching || !truckName.trim() || ownerPin.length !== 4}
                  className="touch-target flex flex-1 items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-sm font-bold text-white hover:bg-accent-hover disabled:opacity-40 transition"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {launching ? 'Provisioning Workspace...' : 'Provision Tenant & Launch POS'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
