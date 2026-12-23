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

export function TopNav() {
  const { tenant, activeStaff, lockTerminal, isDemoMode } = useAuthStore();
  const { isOnline, pendingCount, isSyncing } = useOfflineSync(tenant.id);
  const [fleetOpen, setFleetOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);

  const navItems = [
    { to: '/pos', label: 'POS', icon: ShoppingBag },
    { to: '/tables', label: 'Tables', icon: UtensilsCrossed },
    { to: '/aggregators', label: 'Delivery', icon: Truck },
    { to: '/kds', label: 'KDS', icon: ChefHat },
    { to: '/orders', label: 'Orders', icon: Receipt },
    { to: '/inventory', label: 'Stock', icon: Boxes },
    { to: '/expenses', label: 'Expenses', icon: Wallet },
    { to: '/loyalty', label: 'Rewards', icon: Award },
    { to: '/admin', label: 'Admin', icon: LayoutDashboard },
    { to: '/hardware', label: 'Printers', icon: Printer },
    { to: `/board/${tenant.slug}`, label: 'Token TV', icon: Monitor },
    { to: `/menu/${tenant.slug}`, label: 'QR Menu', icon: QrCode },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-surface/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5">
        {/* Brand + Tenant Fleet Switcher */}
        <button
          type="button"
          onClick={() => setFleetOpen(true)}
          className="flex items-center gap-3 shrink-0 text-left rounded-xl p-1 hover:bg-white/5 transition"
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-white shadow-lg shadow-accent/25">
            <Coffee className="h-5 w-5" />
          </div>
          <div className="hidden xl:block">
            <div className="flex items-center gap-1.5">
              <h1 className="text-sm font-bold tracking-tight text-ink">{tenant.name}</h1>
              <ChevronDown className="h-3.5 w-3.5 text-ink-muted" />
              {isDemoMode && (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-400">
                  Demo
                </span>
              )}
            </div>
            <p className="text-xs text-ink-muted">
              {activeStaff ? `${activeStaff.full_name} • ${activeStaff.role.toUpperCase()}` : 'Terminal 01'}
            </p>
          </div>
        </button>

        {/* Navigation Pills */}
        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `touch-target flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-accent text-white shadow-md shadow-accent/25'
                    : 'bg-elevated/70 text-ink-muted hover:bg-elevated hover:text-ink'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="hidden md:inline">{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Status + PIN Lock */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSyncModalOpen(true)}
            title="Inspect offline queue & sync status"
            className={`touch-target flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
              isOnline
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400'
                : 'border-rose-500/30 bg-rose-500/15 text-rose-400'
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
            className="touch-target flex items-center gap-1.5 rounded-xl border border-white/10 bg-elevated px-3 py-2 text-xs font-semibold text-ink hover:border-accent/50 hover:text-accent transition"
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
