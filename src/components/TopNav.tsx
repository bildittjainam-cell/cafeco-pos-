import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Award,
  Boxes,
  ChefHat,
  ChevronDown,
  Coffee,
  LayoutDashboard,
  Lock,
  Monitor,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
  Wallet,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { FleetSwitcherModal } from './FleetSwitcherModal';
import { OfflineQueueModal } from './OfflineQueueModal';
import type { StaffRole } from '@/types/pos';

export function TopNav() {
  const { tenant, activeStaff, lockTerminal, isDemoMode } = useAuthStore();
  const { isOnline, pendingCount, isSyncing } = useOfflineSync(tenant.id);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const allNavItems: { to: string; label: string; icon: typeof ShoppingBag; roles?: StaffRole[] }[] = [
    { to: '/pos', label: 'POS', icon: ShoppingBag, roles: ['owner', 'admin', 'cashier'] },
    { to: '/tables', label: 'Tables', icon: UtensilsCrossed, roles: ['owner', 'admin', 'cashier'] },
    { to: '/aggregators', label: 'Delivery', icon: Truck, roles: ['owner', 'admin', 'cashier'] },
    { to: '/kds', label: 'KDS', icon: ChefHat, roles: ['owner', 'admin', 'cashier', 'kitchen'] },
    { to: '/orders', label: 'Orders', icon: Receipt, roles: ['owner', 'admin', 'cashier'] },
    { to: '/inventory', label: 'Stock', icon: Boxes, roles: ['owner', 'admin'] },
    { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['owner', 'admin'] },
    { to: '/loyalty', label: 'Rewards', icon: Award, roles: ['owner', 'admin', 'cashier'] },
    { to: '/admin', label: 'Admin', icon: LayoutDashboard, roles: ['owner', 'admin'] },
    { to: '/hardware', label: 'Printers', icon: Printer, roles: ['owner', 'admin'] },
    { to: `/board/${tenant.slug}`, label: 'Token TV', icon: Monitor },
    { to: `/menu/${tenant.slug}`, label: 'QR Menu', icon: QrCode },
  ];

  const navItems = allNavItems.filter(
    (item) => !item.roles || (activeStaff && item.roles.includes(activeStaff.role))
  );

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5">
        {/* Brand + Tenant Fleet Switcher */}
        <button
          type="button"
          onClick={() => setFleetOpen(true)}
          className="flex items-center gap-3 shrink-0 text-left rounded-xl p-1 hover:bg-elevated transition"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white shadow-lg shadow-accent/25">
            <Coffee className="h-5 w-5" />
          </div>
          <div className="hidden xl:block">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold tracking-tight text-ink">{tenant.name}</h1>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              {isDemoMode && (
                <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">
                  Demo
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              {activeStaff ? `${activeStaff.full_name} • ${activeStaff.role.toUpperCase()}` : 'Terminal 01'}
            </p>
          </div>
        </button>

        {/* Navigation Pills (Centered with icons, scrollbar underneath) */}
        <nav className="flex-1 min-w-0 overflow-x-auto nav-scrollbar">
          <div className="flex w-max min-w-full items-center justify-center gap-1.5 px-1 py-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `touch-target shrink-0 flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-center text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'border-accent bg-accent text-white shadow-sm'
                      : 'border-border bg-elevated text-ink-muted hover:border-ink/20 hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        {/* Status + PIN Lock */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            title="Inspect offline queue & sync status"
            className={`touch-target flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isOnline
                ? 'border-success/30 bg-success/10 text-success'
                : 'border-danger/30 bg-danger/10 text-danger'
            }`}
          >
            {isSyncing ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : isOnline ? (
              <Wifi className="h-4 w-4" />
            ) : (
              <WifiOff className="h-4 w-4" />
            )}
            <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline'}</span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-black">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={lockTerminal}
            className="touch-target flex items-center gap-1.5 rounded-xl border border-border bg-elevated px-3 py-2 text-xs font-semibold text-ink hover:border-accent/50 hover:text-accent transition"
          >
            <Lock className="h-4 w-4" />
            <span className="hidden lg:inline">Switch PIN</span>
          </button>
        </div>
      </div>

      {fleetOpen && <FleetSwitcherModal onClose={() => setFleetOpen(false)} />}
      {syncModalOpen && <OfflineQueueModal onClose={() => setSyncModalOpen(false)} />}
    </header>
  );
}
