import { useMemo, useState } from 'react';
import { AlertTriangle, Boxes, Minus, Plus } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { DEMO_INVENTORY, type InventoryItem } from '@/lib/phase4DemoData';

export function InventoryPage() {
  const { tenant } = useAuthStore();
  const [items, setItems] = useState<InventoryItem[]>(DEMO_INVENTORY);
  const [catFilter, setCatFilter] = useState<string>('all');

  const filtered = useMemo(() => {
    if (catFilter === 'all') return items;
    if (catFilter === 'low') return items.filter((i) => i.currentStock <= i.reorderLevel);
    return items.filter((i) => i.category === catFilter);
  }, [items, catFilter]);

  const lowCount = items.filter((i) => i.currentStock <= i.reorderLevel).length;
  const totalValue = items.reduce((s, i) => s + i.currentStock * i.costPerUnit, 0);

  const adjustStock = (id: string, delta: number) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id
          ? { ...i, currentStock: Math.max(0, Number((i.currentStock + delta).toFixed(2))) }
          : i
      )
    );
  };

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-5 space-y-5">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
            <Boxes className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-ink">Truck Inventory &amp; Raw Materials</h2>
            <p className="text-xs text-ink-muted">
              Stock Value: <strong className="text-ink">{tenant.currency_symbol}{totalValue.toLocaleString('en-IN')}</strong> •{' '}
              <span className={lowCount > 0 ? 'text-amber-400 font-semibold' : 'text-emerald-400'}>
                {lowCount} Low Stock Alerts
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-xl bg-elevated p-1 border border-white/10 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: 'All' },
            { id: 'low', label: `Low Stock (${lowCount})` },
            { id: 'Coffee & Dairy', label: 'Coffee & Dairy' },
            { id: 'Bakery & Buns', label: 'Bakery' },
            { id: 'Proteins & Cheese', label: 'Proteins' },
            { id: 'Packaging', label: 'Packaging' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCatFilter(c.id)}
              className={`touch-target rounded-lg px-3.5 text-xs font-semibold whitespace-nowrap transition ${
                catFilter === c.id ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => {
          const isLow = item.currentStock <= item.reorderLevel;
          return (
            <div
              key={item.id}
              className={`glass-panel rounded-2xl p-5 space-y-4 ${
                isLow ? 'border-amber-500/60' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                    {item.category}
                  </span>
                  <h3 className="text-sm font-bold text-ink mt-0.5">{item.name}</h3>
                  <p className="text-xs text-ink-muted">{item.supplierName}</p>
                </div>
                {isLow && (
                  <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold text-amber-400">
                    <AlertTriangle className="h-3 w-3" />
                    Reorder
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 px-4 py-3">
                <div>
                  <div className="text-[11px] text-ink-muted">On Hand</div>
                  <div className={`text-xl font-black ${isLow ? 'text-amber-400' : 'text-ink'}`}>
                    {item.currentStock} {item.unit}
                  </div>
                </div>
                <div className="text-right text-xs text-ink-muted">
                  <div>Min: {item.reorderLevel} {item.unit}</div>
                  <div>{tenant.currency_symbol}{item.costPerUnit}/{item.unit}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => adjustStock(item.id, -1)}
                  className="touch-target flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-elevated text-xs font-bold text-ink-muted hover:text-ink"
                >
                  <Minus className="h-4 w-4" />
                  Use 1 {item.unit}
                </button>
                <button
                  type="button"
                  onClick={() => adjustStock(item.id, 5)}
                  className="touch-target flex items-center justify-center gap-1.5 rounded-xl bg-accent/15 border border-accent/40 text-xs font-bold text-accent hover:bg-accent hover:text-white transition"
                >
                  <Plus className="h-4 w-4" />
                  Restock +5
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
