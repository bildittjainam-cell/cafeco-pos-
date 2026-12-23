import { useMemo, useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_EXPENSES, type ExpenseCategory, type TruckExpense } from '@/lib/phase6DemoData';

const CATEGORIES: ExpenseCategory[] = [
  'Generator Fuel',
  'Ice & Gas',
  'Dairy & Produce',
  'Packaging',
  'Staff Meals',
  'Other',
];

export function ExpensesPage() {
  const { tenant, activeStaff } = useAuthStore();
  const [expenses, setExpenses] = useState<TruckExpense[]>(DEMO_EXPENSES);
  const [catFilter, setCatFilter] = useState<string>('all');

  const [category, setCategory] = useState<ExpenseCategory>('Generator Fuel');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paidFrom, setPaidFrom] = useState<'cash_drawer' | 'upi' | 'bank'>('cash_drawer');

  const filtered = useMemo(() => {
    if (catFilter === 'all') return expenses;
    return expenses.filter((e) => e.category === catFilter);
  }, [expenses, catFilter]);

  const cashOutTotal = expenses
    .filter((e) => e.paidFrom === 'cash_drawer')
    .reduce((s, e) => s + e.amount, 0);
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!description.trim() || !num || num <= 0) return;

    setExpenses((prev) => [
      {
        id: `exp-${Date.now()}`,
        category,
        description: description.trim(),
        amount: num,
        paidFrom,
        recordedBy: activeStaff?.full_name ?? 'Staff',
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setDescription('');
    setAmount('');
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Petty Cash &amp; Truck Expenses</h2>
            <p className="text-xs text-ink-muted">
              Total Today: <strong className="text-ink">{tenant.currency_symbol}{totalExpenses.toFixed(0)}</strong> •{' '}
              Drawer Cash-Out: <strong className="text-amber-400">{tenant.currency_symbol}{cashOutTotal.toFixed(0)}</strong>
            </p>
          </div>
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="touch-target rounded-xl border border-white/10 bg-elevated px-3.5 text-xs font-semibold text-ink focus:border-accent focus:outline-none"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5 items-start">
        <div className="space-y-3">
          {filtered.map((exp) => (
            <div
              key={exp.id}
              className="glass-panel rounded-2xl p-4 flex items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-elevated px-2 py-0.5 text-[10px] font-bold uppercase text-accent">
                    {exp.category}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {new Date(exp.createdAt).toLocaleTimeString('en-IN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}{' '}
                    • {exp.recordedBy}
                  </span>
                </div>
                <div className="mt-1 text-sm font-bold text-ink">{exp.description}</div>
              </div>

              <div className="text-right shrink-0">
                <div className="text-base font-black text-rose-400">
                  -{tenant.currency_symbol}
                  {exp.amount.toFixed(0)}
                </div>
                <div className="text-[10px] font-semibold uppercase text-ink-muted">
                  {exp.paidFrom.replace('_', ' ')}
                </div>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="glass-panel rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-ink">Record Truck Payout</h3>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-ink-muted mb-1">Description</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., 2x Ice bags, 5L milk..."
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ink-muted mb-1">
                Amount ({tenant.currency_symbol})
              </label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-2.5 text-sm font-bold text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">Paid From</label>
              <select
                value={paidFrom}
                onChange={(e) =>
                  setPaidFrom(e.target.value as 'cash_drawer' | 'upi' | 'bank')
                }
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              >
                <option value="cash_drawer">Cash Drawer</option>
                <option value="upi">Business UPI</option>
                <option value="bank">Bank / Card</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-accent py-3 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover flex items-center justify-center gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Record Expense
          </button>
        </form>
      </div>
    </div>
  );
}
