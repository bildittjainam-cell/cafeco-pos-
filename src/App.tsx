import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/features/auth/store/authStore';
import { PinGate } from '@/features/auth/PinGate';
import { TopNav } from '@/components/TopNav';
import type { StaffRole } from '@/types/pos';

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const PosTerminal = lazy(() =>
  import('@/features/pos/PosTerminal').then((m) => ({ default: m.PosTerminal }))
);
const KitchenDisplay = lazy(() =>
  import('@/features/kds/KitchenDisplay').then((m) => ({ default: m.KitchenDisplay }))
);
const AdminDashboard = lazy(() =>
  import('@/features/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const QrMenuPage = lazy(() =>
  import('@/features/qr/QrMenuPage').then((m) => ({ default: m.QrMenuPage }))
);
const FloorPlanPage = lazy(() =>
  import('@/features/tables/FloorPlanPage').then((m) => ({ default: m.FloorPlanPage }))
);
const AggregatorQueuePage = lazy(() =>
  import('@/features/aggregators/AggregatorQueuePage').then((m) => ({
    default: m.AggregatorQueuePage,
  }))
);
const OrderHistoryPage = lazy(() =>
  import('@/features/orders/OrderHistoryPage').then((m) => ({ default: m.OrderHistoryPage }))
);
const HardwareSetupPage = lazy(() =>
  import('@/features/hardware/HardwareSetupPage').then((m) => ({ default: m.HardwareSetupPage }))
);
const LoyaltyPage = lazy(() =>
  import('@/features/loyalty/LoyaltyPage').then((m) => ({ default: m.LoyaltyPage }))
);
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const TokenBoardPage = lazy(() =>
  import('@/features/board/TokenBoardPage').then((m) => ({ default: m.TokenBoardPage }))
);
const ExpensesPage = lazy(() =>
  import('@/features/expenses/ExpensesPage').then((m) => ({ default: m.ExpensesPage }))
);
const OnboardingPage = lazy(() =>
  import('@/features/onboarding/OnboardingPage').then((m) => ({ default: m.OnboardingPage }))
);

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-xs font-semibold text-ink-muted">
      Loading Cafyco module...
    </div>
  );
}

function StaffShell({
  children,
  allowedRoles,
}: {
  children: React.ReactNode;
  allowedRoles?: StaffRole[];
}) {
  const isPinLocked = useAuthStore((s) => s.isPinLocked);
  const activeStaff = useAuthStore((s) => s.activeStaff);
  if (isPinLocked || !activeStaff) {
    return <PinGate />;
  }
  if (allowedRoles && !allowedRoles.includes(activeStaff.role)) {
    const fallback = activeStaff.role === 'kitchen' ? '/kds' : '/pos';
    return <Navigate to={fallback} replace />;
  }
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <TopNav />
      <main>
        <Suspense fallback={<PageLoader />}>{children}</Suspense>
      </main>
    </div>
  );
}

function RoleDefaultRedirect() {
  const activeStaff = useAuthStore((s) => s.activeStaff);
  const target = activeStaff?.role === 'kitchen' ? '/kds' : '/pos';
  return <Navigate to={target} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public SaaS Landing, Signup & Customer QR Self-Ordering */}
        <Route
          path="/"
          element={
            <Suspense fallback={<PageLoader />}>
              <LandingPage />
            </Suspense>
          }
        />
        <Route
          path="/signup"
          element={
            <Suspense fallback={<PageLoader />}>
              <OnboardingPage />
            </Suspense>
          }
        />
        <Route
          path="/menu/:tenantSlug"
          element={
            <Suspense fallback={<PageLoader />}>
              <QrMenuPage />
            </Suspense>
          }
        />
        <Route
          path="/board/:tenantSlug"
          element={
            <Suspense fallback={<PageLoader />}>
              <TokenBoardPage />
            </Suspense>
          }
        />
        <Route
          path="/onboarding"
          element={
            <Suspense fallback={<PageLoader />}>
              <OnboardingPage />
            </Suspense>
          }
        />

        {/* Staff Terminal Routes (PIN + Role Protected) */}
        <Route
          path="/pos"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier']}>
              <PosTerminal />
            </StaffShell>
          }
        />
        <Route
          path="/tables"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier']}>
              <FloorPlanPage />
            </StaffShell>
          }
        />
        <Route
          path="/aggregators"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier']}>
              <AggregatorQueuePage />
            </StaffShell>
          }
        />
        <Route
          path="/kds"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier', 'kitchen']}>
              <KitchenDisplay />
            </StaffShell>
          }
        />
        <Route
          path="/orders"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier']}>
              <OrderHistoryPage />
            </StaffShell>
          }
        />
        <Route
          path="/inventory"
          element={
            <StaffShell allowedRoles={['owner', 'admin']}>
              <InventoryPage />
            </StaffShell>
          }
        />
        <Route
          path="/expenses"
          element={
            <StaffShell allowedRoles={['owner', 'admin']}>
              <ExpensesPage />
            </StaffShell>
          }
        />
        <Route
          path="/loyalty"
          element={
            <StaffShell allowedRoles={['owner', 'admin', 'cashier']}>
              <LoyaltyPage />
            </StaffShell>
          }
        />
        <Route
          path="/admin"
          element={
            <StaffShell allowedRoles={['owner', 'admin']}>
              <AdminDashboard />
            </StaffShell>
          }
        />
        <Route
          path="/hardware"
          element={
            <StaffShell allowedRoles={['owner', 'admin']}>
              <HardwareSetupPage />
            </StaffShell>
          }
        />

        <Route path="*" element={<RoleDefaultRedirect />} />
      </Routes>
    </BrowserRouter>
  );
}
