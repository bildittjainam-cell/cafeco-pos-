import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth, type AppRole, type PlanTier } from '@/context/AuthContext';

const PLAN_RANK: Record<PlanTier, number> = {
  starter: 1,
  pro: 2,
  fleet: 3,
};

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: AppRole[];
  requiredPlan?: PlanTier;
  fallbackPath?: string;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredPlan,
  fallbackPath = '/',
}: ProtectedRouteProps) {
  const { session, claims, activeOperator, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] text-sm font-medium text-[#5F5E61]">
        Verifying CafeCo session...
      </div>
    );
  }

  if (!session || !claims.is_active) {
    return <Navigate to={fallbackPath} replace />;
  }

  const effectiveRole: AppRole = activeOperator?.role ?? claims.role;

  if (allowedRoles && !allowedRoles.includes(effectiveRole)) {
    const roleRedirect = effectiveRole === 'kitchen' ? '/kds' : '/pos';
    return <Navigate to={roleRedirect} replace />;
  }

  if (requiredPlan && PLAN_RANK[claims.plan_tier] < PLAN_RANK[requiredPlan]) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#FAF9F6] p-6">
        <div className="max-w-md rounded-xl border border-[#E4E1E6] bg-[#FFFFFF] p-6 text-center shadow-sm">
          <h2 className="text-base font-bold text-[#1C1B1E]">Plan Upgrade Required</h2>
          <p className="mt-2 text-sm text-[#5F5E61]">
            This feature requires the <span className="font-semibold uppercase text-[#D96B27]">{requiredPlan}</span> plan.
            Your current plan is <span className="font-semibold uppercase">{claims.plan_tier}</span>.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
