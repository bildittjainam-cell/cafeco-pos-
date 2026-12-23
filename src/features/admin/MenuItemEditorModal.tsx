import { useState } from 'react';
import { Check, Save, X } from 'lucide-react';
import type { Category, MenuItemWithModifiers } from '@/types/pos';

interface MenuItemEditorModalProps {
  item: MenuItemWithModifiers;
  categories: Category[];
  currencySymbol: string;
  onClose: () => void;
  onSave: (updated: Partial<MenuItemWithModifiers> & { id: string }) => void;
}

const KDS_STATIONS = ['Barista Bar', 'Hot Kitchen', 'Bakery Pass'] as const;

export function MenuItemEditorModal({
  item,
  categories,
  currencySymbol,
  onClose,
  onSave,
}: MenuItemEditorModalProps) {
  const [name, setName] = useState(item.name);
  const [categoryId, setCategoryId] = useState(item.category_id);
  const [basePrice, setBasePrice] = useState(Number(item.base_price));
  const [isVeg, setIsVeg] = useState(item.is_veg);
  const [kdsStation, setKdsStation] = useState(item.kds_station);
  const [imageUrl, setImageUrl] = useState(item.image_url ?? '');
  const [attachedGroupIds, setAttachedGroupIds] = useState<string[]>(
    item.modifier_groups.map((g) => g.id)
  );

  const toggleGroup = (gid: string) => {
    setAttachedGroupIds((prev) =>
      prev.includes(gid) ? prev.filter((id) => id !== gid) : [...prev, gid]
    );
  };

  const handleSave = () => {
    onSave({
      id: item.id,
      name: name.trim() || item.name,
      category_id: categoryId,
      base_price: Math.max(0, basePrice),
      is_veg: isVeg,
      kds_station: kdsStation,
      image_url: imageUrl.trim() || null,
      modifier_groups: item.modifier_groups.filter((g) => attachedGroupIds.includes(g.id)),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-2xl rounded-3xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-white/10 p-5">
          <div>
            <h3 className="text-lg font-bold text-ink">Edit Menu Item</h3>
            <p className="text-xs text-ink-muted">Syncs to POS, KDS &amp; QR Menu</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="touch-target flex items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover"
            >
              <Save className="h-4 w-4" />
              Save Changes
            </button>
            <button
              type="button"
              onClick={onClose}
              className="touch-target flex items-center justify-center rounded-xl bg-elevated text-ink-muted hover:text-ink"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-5">
          {/* Left: Photo & Veg/Non-Veg */}
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-elevated">
              {imageUrl ? (
                <img src={imageUrl} alt={name} className="h-40 w-full object-cover" />
              ) : (
                <div className="flex h-40 items-center justify-center text-xs text-ink-muted">
                  No Image
                </div>
              )}
              <div className="p-2.5">
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Photo URL..."
                  className="w-full rounded-lg border border-white/10 bg-surface px-2.5 py-1.5 text-[11px] text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-ink-muted mb-2">Dietary Classification</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsVeg(true)}
                  className={`touch-target rounded-xl border text-xs font-bold transition ${
                    isVeg
                      ? 'border-emerald-400 bg-emerald-500/15 text-emerald-400'
                      : 'border-white/10 bg-elevated text-ink-muted'
                  }`}
                >
                  ● Veg
                </button>
                <button
                  type="button"
                  onClick={() => setIsVeg(false)}
                  className={`touch-target rounded-xl border text-xs font-bold transition ${
                    !isVeg
                      ? 'border-rose-500 bg-rose-500/15 text-rose-400'
                      : 'border-white/10 bg-elevated text-ink-muted'
                  }`}
                >
                  ● Non-Veg
                </button>
              </div>
            </div>
          </div>

          {/* Right: Details, Station, Modifiers */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-ink-muted mb-1">Item Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">Menu Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-semibold text-ink focus:border-accent focus:outline-none"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-ink-muted mb-1">
                  Base Price ({currencySymbol})
                </label>
                <input
                  type="number"
                  value={basePrice}
                  onChange={(e) => setBasePrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-bold text-ink focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-ink-muted mb-2">
                KDS Kitchen Station Routing
              </div>
              <div className="grid grid-cols-3 gap-2">
                {KDS_STATIONS.map((station) => (
                  <button
                    key={station}
                    type="button"
                    onClick={() => setKdsStation(station)}
                    className={`touch-target rounded-xl border px-2 text-xs font-bold transition ${
                      kdsStation === station
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-white/10 bg-elevated text-ink-muted'
                    }`}
                  >
                    {station}
                  </button>
                ))}
              </div>
            </div>

            {item.modifier_groups.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-ink-muted mb-2">
                  Attached Modifier Groups
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {item.modifier_groups.map((grp) => {
                    const active = attachedGroupIds.includes(grp.id);
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => toggleGroup(grp.id)}
                        className={`touch-target flex items-center justify-between rounded-xl border px-3 text-xs font-semibold ${
                          active
                            ? 'border-accent bg-accent/10 text-ink'
                            : 'border-white/10 bg-elevated text-ink-muted'
                        }`}
                      >
                        <span>{grp.name}</span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full ${
                            active ? 'bg-accent text-white' : 'border border-white/25'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
