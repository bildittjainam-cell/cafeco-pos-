import { useState } from 'react';
import { CheckCircle2, History, KeyRound, Plus, Save, Store, Tag, UserPlus } from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { hashPinSha256 } from '@/lib/crypto';
import type { StaffRole } from '@/types/pos';
import { usePromoStore } from './promoStore';
import { useAuditStore } from './auditStore';

export function StaffSettingsPanel() {
  const { tenant, staffList, setTenant, setStaffList } = useAuthStore();
  const { promos, addPromo, togglePromo } = usePromoStore();
  const { entries } = useAuditStore();

  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'flat'>('percent');
  const [promoVal, setPromoVal] = useState(10);

  const [truckName, setTruckName] = useState(tenant.name);
  const [upiVpa, setUpiVpa] = useState(tenant.upi_vpa ?? '');
  const [gstNumber, setGstNumber] = useState(tenant.gst_number ?? '');
  const [taxRate, setTaxRate] = useState(Number(tenant.tax_rate_percent));
  const [qrEnabled, setQrEnabled] = useState(tenant.qr_ordering_enabled);

  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('cashier');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const flash = (msg: string) => {
    setSavedBanner(msg);
    setTimeout(() => setSavedBanner(null), 2500);
  };

  const handleSaveTenant = (e: React.FormEvent) => {
    e.preventDefault();
    setTenant({
      ...tenant,
      name: truckName.trim() || tenant.name,
      upi_vpa: upiVpa.trim() || null,
      gst_number: gstNumber.trim() || null,
      tax_rate_percent: Math.max(0, Math.min(50, taxRate)),
      qr_ordering_enabled: qrEnabled,
    });
    flash('Truck profile, GST & UPI settings saved');
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffName.trim() || newStaffPin.length !== 4) return;
    const pinHash = await hashPinSha256(newStaffPin);
    setStaffList([
      ...staffList,
      {
        id: `staff-${Date.now()}`,
        tenant_id: tenant.id,
        full_name: newStaffName.trim(),
        role: newStaffRole,
        pin_code_hash: pinHash,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ]);
    setNewStaffName('');
    setNewStaffPin('');
    flash('Staff profile added with encrypted PIN');
  };

  const toggleStaffActive = (id: string) => {
    setStaffList(
      staffList.map((s) => (s.id === id ? { ...s, is_active: !s.is_active } : s))
    );
  };

  return (
    <div className="space-y-5">
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {savedBanner}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Truck & Tax / UPI Settings */}
        <form onSubmit={handleSaveTenant} className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-ink">
            <Store className="h-4 w-4 text-accent" />
            Truck Profile, GST &amp; UPI Settings
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-ink-muted mb-1">Food Truck Name</label>
              <input
                type="text"
                value={truckName}
                onChange={(e) => setTruckName(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">UPI VPA (for QR Pay)</label>
              <input
                type="text"
                value={upiVpa}
                onChange={(e) => setUpiVpa(e.target.value)}
                placeholder="cafeco@okaxis"
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-mono text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">GSTIN</label>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-mono text-ink focus:border-accent focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-ink-muted mb-1">GST Tax Rate (%)</label>
              <input
                type="number"
                step="0.5"
                value={taxRate}
                onChange={(e) => setTaxRate(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-elevated px-3 py-2.5 text-sm font-bold text-ink focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 px-4 py-3">
            <div>
              <div className="text-xs font-bold text-ink">Public QR Self-Ordering</div>
              <div className="text-[11px] text-ink-muted">Allow customers to order via QR menu</div>
            </div>
            <button
              type="button"
              onClick={() => setQrEnabled((q) => !q)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                qrEnabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-surface text-ink-muted'
              }`}
            >
              {qrEnabled ? 'Enabled' : 'Paused'}
            </button>
          </div>

          <button
            type="submit"
            className="touch-target w-full rounded-xl bg-accent py-3 text-xs font-bold text-white shadow-lg shadow-accent/25 hover:bg-accent-hover flex items-center justify-center gap-1.5"
          >
            <Save className="h-4 w-4" />
            Save Truck Settings
          </button>
        </form>

        {/* Staff PIN Management */}
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-ink">
            <KeyRound className="h-4 w-4 text-accent" />
            Staff &amp; PIN Access Control
          </div>

          <div className="space-y-2 max-h-52 overflow-y-auto">
            {staffList.map((staff) => (
              <div
                key={staff.id}
                className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-bold text-ink">{staff.full_name}</div>
                  <div className="text-[11px] uppercase text-ink-muted">{staff.role}</div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleStaffActive(staff.id)}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                    staff.is_active
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-rose-500/15 text-rose-400'
                  }`}
                >
                  {staff.is_active ? 'Active' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={(e) => void handleAddStaff(e)} className="border-t border-white/10 pt-4 space-y-3">
            <div className="text-xs font-bold text-ink flex items-center gap-1.5">
              <UserPlus className="h-3.5 w-3.5 text-accent" />
              Add New Staff PIN
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                required
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="Full Name"
                className="col-span-3 sm:col-span-1 rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs text-ink"
              />
              <select
                value={newStaffRole}
                onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
                className="rounded-xl border border-white/10 bg-elevated px-2.5 py-2 text-xs text-ink"
              >
                <option value="cashier">Cashier</option>
                <option value="kitchen">Kitchen</option>
                <option value="admin">Manager</option>
              </select>
              <input
                type="password"
                required
                maxLength={4}
                pattern="\d{4}"
                value={newStaffPin}
                onChange={(e) => setNewStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN"
                className="rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs font-mono text-ink"
              />
            </div>
            <button
              type="submit"
              className="touch-target w-full rounded-xl border border-accent/40 bg-accent/15 py-2.5 text-xs font-bold text-accent hover:bg-accent hover:text-white transition"
            >
              Create Staff Profile
            </button>
          </form>
        </div>
      </div>

      {/* Promo Codes Manager */}
      <div className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-base font-bold text-ink">
            <Tag className="h-4 w-4 text-accent" />
            Promo Codes &amp; Happy Hour Discounts
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {promos.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 p-3.5 text-xs"
            >
              <div>
                <div className="font-mono text-sm font-black text-ink">{p.code}</div>
                <div className="text-[11px] text-ink-muted">
                  {p.discountType === 'percent'
                    ? `${p.discountValue}% off`
                    : `${tenant.currency_symbol}${p.discountValue} off`}{' '}
                  (Min {tenant.currency_symbol}
                  {p.minOrderAmount})
                </div>
              </div>
              <button
                type="button"
                onClick={() => togglePromo(p.id)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                  p.isActive
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-surface text-ink-muted'
                }`}
              >
                {p.isActive ? 'Active' : 'Paused'}
              </button>
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!promoCode.trim()) return;
            addPromo({
              code: promoCode,
              discountType: promoType,
              discountValue: promoVal,
              minOrderAmount: 150,
              isActive: true,
            });
            setPromoCode('');
            flash('Promo code created');
          }}
          className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10"
        >
          <input
            type="text"
            value={promoCode}
            onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
            placeholder="NEWCODE"
            className="rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs font-mono text-ink"
          />
          <select
            value={promoType}
            onChange={(e) => setPromoType(e.target.value as 'percent' | 'flat')}
            className="rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs text-ink"
          >
            <option value="percent">% Percent</option>
            <option value="flat">{tenant.currency_symbol} Flat</option>
          </select>
          <input
            type="number"
            min={1}
            value={promoVal}
            onChange={(e) => setPromoVal(Number(e.target.value))}
            className="w-24 rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs font-bold text-ink"
          />
          <button
            type="submit"
            className="touch-target flex items-center gap-1 rounded-xl bg-accent px-4 text-xs font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            Add Promo
          </button>
        </form>
      </div>

      {/* Staff Audit Trail */}
      <div className="glass-panel rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-base font-bold text-ink">
          <History className="h-4 w-4 text-accent" />
          Audit &amp; Activity Log
        </div>
        <div className="space-y-2 max-h-56 overflow-y-auto">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-elevated/60 px-3.5 py-2.5 text-xs"
            >
              <div>
                <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent mr-2">
                  {entry.action}
                </span>
                <span className="font-semibold text-ink">{entry.actorName}</span>
                <span className="text-ink-muted"> — {entry.detail}</span>
              </div>
              <span className="text-[11px] text-ink-muted shrink-0">
                {new Date(entry.createdAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
