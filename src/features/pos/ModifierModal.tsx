import { useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { MenuItemWithModifiers, ModifierOptionRow, SelectedModifier } from '@/types/pos';

interface ModifierModalProps {
  item: MenuItemWithModifiers;
  currencySymbol: string;
  onClose: () => void;
  onConfirm: (modifiers: SelectedModifier[], quantity: number, notes: string) => void;
}

export function ModifierModal({
  item,
  currencySymbol,
  onClose,
  onConfirm,
}: ModifierModalProps) {
  const [selectedByGroup, setSelectedByGroup] = useState<Record<string, SelectedModifier[]>>(() => {
    const init: Record<string, SelectedModifier[]> = {};
    for (const group of item.modifier_groups) {
      if (group.min_select >= 1 && group.options.length > 0) {
        const first = group.options[0];
        init[group.id] = [{ id: first.id, name: first.name, price_delta: Number(first.price_delta) }];
      } else {
        init[group.id] = [];
      }
    }
    return init;
  });
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  const toggleOption = (groupId: string, maxSelect: number, opt: ModifierOptionRow) => {
    setSelectedByGroup((prev) => {
      const current = prev[groupId] ?? [];
      const exists = current.some((m) => m.id === opt.id);

      if (maxSelect === 1) {
        return {
          ...prev,
          [groupId]: exists
            ? []
            : [{ id: opt.id, name: opt.name, price_delta: Number(opt.price_delta) }],
        };
      }

      if (exists) {
        return { ...prev, [groupId]: current.filter((m) => m.id !== opt.id) };
      }
      if (current.length >= maxSelect) {
        return prev;
      }
      return {
        ...prev,
        [groupId]: [
          ...current,
          { id: opt.id, name: opt.name, price_delta: Number(opt.price_delta) },
        ],
      };
    });
  };

  const allSelected = Object.values(selectedByGroup).flat();
  const unitPrice =
    Number(item.base_price) + allSelected.reduce((sum, m) => sum + Number(m.price_delta), 0);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="glass-panel w-full max-w-lg rounded-t-3xl sm:rounded-3xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 p-5">
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`h-3 w-3 rounded-sm border flex items-center justify-center ${
                  item.is_veg ? 'border-emerald-400' : 'border-rose-500'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    item.is_veg ? 'bg-emerald-400' : 'bg-rose-500'
                  }`}
                />
              </span>
              <h3 className="text-lg font-bold text-ink">{item.name}</h3>
            </div>
            {item.description && (
              <p className="mt-1 text-xs text-ink-muted">{item.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target flex items-center justify-center rounded-xl bg-elevated text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modifier Groups */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {item.modifier_groups.map((group) => {
            const current = selectedByGroup[group.id] ?? [];
            return (
              <div key={group.id}>
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-sm font-semibold text-ink">{group.name}</h4>
                  <span className="text-[11px] font-medium text-ink-muted">
                    {group.min_select >= 1 ? 'Required' : 'Optional'} • Max {group.max_select}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.options.map((opt) => {
                    const active = current.some((m) => m.id === opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={!opt.is_available}
                        onClick={() => toggleOption(group.id, group.max_select, opt)}
                        className={`touch-target flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          active
                            ? 'border-accent bg-accent/15 text-ink'
                            : 'border-white/10 bg-elevated/60 text-ink-muted hover:border-white/25'
                        } ${!opt.is_available ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                              active ? 'border-accent bg-accent text-white' : 'border-white/30'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                          </span>
                          {opt.name}
                        </span>
                        {Number(opt.price_delta) > 0 && (
                          <span className="text-accent">
                            +{currencySymbol}
                            {Number(opt.price_delta)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Kitchen Notes */}
          <div>
            <label className="block text-xs font-semibold text-ink-muted mb-2">
              Kitchen / Prep Note
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Extra hot, less ice, no jalapeños..."
              className="w-full rounded-xl border border-white/10 bg-elevated px-3.5 py-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 bg-surface p-4 flex items-center gap-3">
          <div className="flex items-center rounded-xl border border-white/10 bg-elevated">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="touch-target flex items-center justify-center px-3 text-ink-muted hover:text-ink"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="w-8 text-center text-sm font-bold">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => q + 1)}
              className="touch-target flex items-center justify-center px-3 text-ink-muted hover:text-ink"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onConfirm(allSelected, quantity, notes)}
            className="touch-target flex-1 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover transition"
          >
            Add to Bill • {currencySymbol}
            {(unitPrice * quantity).toFixed(0)}
          </button>
        </div>
      </div>
    </div>
  );
}
