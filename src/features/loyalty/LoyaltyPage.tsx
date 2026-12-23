import { useMemo, useState } from 'react';
import { Award, Gift, Plus, Search, UserPlus } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_CUSTOMERS } from '@/lib/phase3DemoData';
import type { CustomerProfile } from '@/types/phase3';

export function LoyaltyPage() {
  const { tenant } = useAuthStore();
  const [customers, setCustomers] = useState<CustomerProfile[]>(DEMO_CUSTOMERS);
  const [search, setSearch] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.phone.toLowerCase().includes(q) ||
        (c.fullName?.toLowerCase().includes(q) ?? false)
    );
  }, [customers, search]);

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPhone.trim()) return;
    const created: CustomerProfile = {
      id: `cust-${Date.now()}`,
      phone: newPhone.trim(),
      fullName: newName.trim() || null,
      pointsBalance: 50, // Welcome bonus
      totalVisits: 1,
      totalSpent: 0,
      lastVisitAt: new Date().toISOString(),
    };
    setCustomers((prev) => [created, ...prev]);
    setNewPhone('');
    setNewName('');
  };

  const adjustPoints = (id: string, delta: number) => {
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, pointsBalance: Math.max(0, c.pointsBalance + delta) } : c
      )
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Brew Rewards &amp; Customer CRM</h2>
            <p className="text-xs text-ink-muted">
              Earn 1 pt per {tenant.currency_symbol}50 spent • Redeem 1 pt = {tenant.currency_symbol}1
            </p>
          </div>
        </div>

        <div className="relative min-w-[240px]">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search phone or customer name..."
            className="touch-target w-full rounded-xl border border-white/10 bg-elevated pl-10 pr-4 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-5 items-start">
        <div className="space-y-3">
          {filtered.map((cust) => (
            <div
              key={cust.id}
              className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="text-sm font-bold text-ink">
                  {cust.fullName ?? 'Walk-in Member'}
                </div>
                <div className="text-xs font-mono text-ink-muted">{cust.phone}</div>
                <div className="mt-1 text-[11px] text-ink-muted">
                  {cust.totalVisits} visits • Total spent {tenant.currency_symbol}
                  {cust.totalSpent.toLocaleString('en-IN')}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase text-accent">Points</div>
                  <div className="text-lg font-black text-ink">{cust.pointsBalance}</div>
                </div>
                <button
                  type="button"
                  onClick={() => adjustPoints(cust.id, 25)}
                  className="touch-target rounded-xl border border-white/10 bg-elevated px-3 text-xs font-bold text-emerald-400 hover:border-emerald-400"
                >
                  +25 pts
                </button>
                <button
                  type="button"
                  disabled={cust.pointsBalance < 50}
                  onClick={() => adjustPoints(cust.id, -50)}
                  className="touch-target flex items-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-bold text-white disabled:opacity-40"
                >
                  <Gift className="h-3.5 w-3.5" />
                  Redeem 50
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Enroll New Member */}
        <form onSubmit={handleAddCustomer} className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <UserPlus className="h-4 w-4 text-accent" />
            Enroll Loyalty Member
          </div>
          <p className="text-xs text-ink-muted">
            New members receive 50 welcome points automatically.
          </p>
          <div>
            <label className="block text-xs text-ink-muted mb-1">WhatsApp / Mobile Number</label>
            <input
              type="tel"
              required
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              placeholder="+91 98XXX XXXXX"
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-muted mb-1">Customer Name (Optional)</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Siddharth K."
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-accent py-3 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover flex items-center justify-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Enroll &amp; Award 50 Pts
          </button>
        </form>
      </div>
    </div>
  );
}
