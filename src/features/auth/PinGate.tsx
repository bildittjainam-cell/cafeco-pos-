import { useEffect, useState } from 'react';
import { Cloud, Coffee, Delete, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { useAuthStore } from './store/authStore';
import { useCart } from '@/hooks/useCart';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export function PinGate() {
  const { tenant, staffList, activeStaff, isDemoMode, verifyAndSwitchStaff, setSession } = useAuthStore();
  const { items, getTotals } = useCart();
  const [selectedId, setSelectedId] = useState<string>(activeStaff?.id ?? staffList[0]?.id ?? '');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [cloudModalOpen, setCloudModalOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const selectedStaff = staffList.find((s) => s.id === selectedId) ?? staffList[0];
  const { totalAmount } = getTotals(tenant.tax_rate_percent);

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError('');
    setPin((prev) => prev + digit);
  };

  const handleClear = () => {
    setPin('');
    setError('');
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleUnlock = async (currentPin = pin) => {
    if (!selectedStaff || currentPin.length < 4) return;
    const ok = await verifyAndSwitchStaff(selectedStaff.id, currentPin);
    if (!ok) {
      setError(
        isDemoMode
          ? 'Invalid PIN. Demo PINs: Owner 1111 • Cashier 2222 • Kitchen 3333'
          : 'Invalid PIN. Please try again.'
      );
      setPin('');
    }
  };

  useEffect(() => {
    if (pin.length === 4) {
      void handleUnlock(pin);
    }
  }, [pin]);

  const roleBadge: Record<string, string> = {
    owner: 'Store Owner • Full Access',
    admin: 'Manager • Admin',
    cashier: 'Lead Cashier • POS',
    kitchen: 'Prep Line • KDS',
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col lg:flex-row">
      {/* Left: Staff Profile Switcher */}
      <div className="w-full lg:w-[400px] border-b lg:border-b-0 lg:border-r border-border bg-surface/60 p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-white shadow-lg shadow-accent/30">
              <Coffee className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">{tenant.name}</h1>
              <p className="text-xs text-ink-muted">Terminal 01 • Select Staff Profile</p>
            </div>
          </div>

          <div className="space-y-3">
            {staffList.map((staff) => {
              const isSelected = staff.id === selectedStaff?.id;
              const initials = staff.full_name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2);
              return (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(staff.id);
                    setPin('');
                    setError('');
                  }}
                  className={`touch-target w-full flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                    isSelected
                      ? 'border-accent bg-accent/10 shadow-lg shadow-accent/10'
                      : 'border-border bg-elevated/50 hover:border-border'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-full text-sm font-bold ${
                        isSelected ? 'bg-accent text-white' : 'bg-white/10 text-ink'
                      }`}
                    >
                      {initials}
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-ink">{staff.full_name}</div>
                      <div className="text-xs text-ink-muted">
                        {roleBadge[staff.role] ?? staff.role}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      staff.is_active ? 'bg-success' : 'bg-ink-muted'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-6 space-y-3">
          {items.length > 0 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3 text-xs text-ink">
              <ShoppingBag className="h-4 w-4 text-accent shrink-0" />
              <span>
                Active cart (<strong>{items.length} items • {tenant.currency_symbol}{totalAmount.toFixed(0)}</strong>) is preserved.
              </span>
            </div>
          )}
          {isDemoMode && (
            <div className="rounded-xl border border-border bg-elevated/50 p-3 text-[11px] text-ink-muted">
              Demo PINs: <span className="text-ink font-mono">1111</span> (Owner) •{' '}
              <span className="text-ink font-mono">2222</span> (Cashier) •{' '}
              <span className="text-ink font-mono">3333</span> (Kitchen)
            </div>
          )}
          <button
            type="button"
            onClick={() => setCloudModalOpen(true)}
            className="touch-target w-full flex items-center justify-center gap-2 rounded-xl border border-border bg-elevated/70 text-xs font-semibold text-ink-muted hover:text-ink hover:border-accent transition"
          >
            <Cloud className="h-4 w-4 text-accent" />
            {isSupabaseConfigured ? 'Supabase Cloud Sign-In' : 'Connect Supabase Cloud'}
          </button>
        </div>
      </div>

      {/* Right: Touch PIN Pad */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-border bg-elevated px-3 py-1 text-xs text-ink-muted mb-3">
              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
              PIN Terminal Lock
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Enter PIN for {selectedStaff?.full_name}
            </h2>
            <p className="text-sm text-ink-muted mt-1">
              {selectedStaff ? roleBadge[selectedStaff.role] : 'Select a profile'}
            </p>
          </div>

          {/* 4 PIN Dots */}
          <div className="flex justify-center gap-4 mb-6">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`h-4 w-4 rounded-full border-2 transition-all ${
                  idx < pin.length
                    ? 'border-accent bg-accent scale-110 shadow-md shadow-accent/40'
                    : 'border-ink/25 bg-transparent'
                }`}
              />
            ))}
          </div>

          {error && (
            <p className="mb-4 text-center text-xs font-medium text-danger">{error}</p>
          )}

          {/* Numpad Grid */}
          <div className="grid grid-cols-3 gap-3">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-16 rounded-2xl border border-border bg-surface text-2xl font-semibold text-ink hover:bg-elevated active:scale-95 transition"
              >
                {digit}
              </button>
            ))}

            <button
              type="button"
              onClick={handleClear}
              className="h-16 rounded-2xl border border-border bg-elevated/70 text-sm font-semibold text-ink-muted hover:text-ink active:scale-95 transition"
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-16 rounded-2xl border border-border bg-surface text-2xl font-semibold text-ink hover:bg-elevated active:scale-95 transition"
            >
              0
            </button>

            <button
              type="button"
              onClick={pin.length === 4 ? () => void handleUnlock() : handleBackspace}
              className="h-16 rounded-2xl bg-accent text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover active:scale-95 transition flex items-center justify-center gap-1"
            >
              {pin.length === 0 ? <Delete className="h-5 w-5" /> : 'Unlock'}
            </button>
          </div>
        </div>
      </div>

      {cloudModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setAuthMsg('');
              if (!isSupabaseConfigured) {
                setAuthMsg('Set VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in .env first.');
                return;
              }
              const { data, error: signInErr } = await supabase.auth.signInWithPassword({
                email,
                password,
              });
              if (signInErr) {
                setAuthMsg(signInErr.message);
                return;
              }
              setSession(data.session);
              setCloudModalOpen(false);
            }}
            className="glass-panel w-full max-w-sm rounded-3xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-ink">Supabase Staff Login</h3>
              <button
                type="button"
                onClick={() => setCloudModalOpen(false)}
                className="text-ink-muted hover:text-ink"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@cafyco.app"
              className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-ink"
            />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-xl border border-border bg-elevated px-3.5 py-2.5 text-sm text-ink"
            />
            {authMsg && <p className="text-xs text-danger">{authMsg}</p>}
            <button
              type="submit"
              className="touch-target w-full rounded-xl bg-accent py-3 text-xs font-bold text-white"
            >
              Sign In to Cloud Tenant
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
