import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type AppRole = 'super_admin' | 'owner' | 'manager' | 'admin' | 'cashier' | 'kitchen' | 'guest';
export type PlanTier = 'starter' | 'pro' | 'fleet';

export interface JwtClaims {
  tenant_id: string | null;
  location_id: string | null;
  role: AppRole;
  plan_tier: PlanTier;
  is_active: boolean;
}

export interface ActiveOperator {
  id: string;
  tenant_id: string;
  location_id: string | null;
  full_name: string;
  role: AppRole;
  is_active: boolean;
  audit_id: string | null;
  operator_token: string;
  expires_at: string;
}

export interface PinVerifyResult {
  ok: boolean;
  error?: string;
  lockedUntil?: string | null;
  attemptsRemaining?: number;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  claims: JwtClaims;
  activeOperator: ActiveOperator | null;
  isLoading: boolean;
  isOfflineDegraded: boolean;
  refreshSessionSilently: () => Promise<Session | null>;
  switchOperatorWithPin: (profileId: string, pin: string) => Promise<PinVerifyResult>;
  lockOperator: () => void;
  signOut: () => Promise<void>;
}

const DEFAULT_CLAIMS: JwtClaims = {
  tenant_id: null,
  location_id: null,
  role: 'guest',
  plan_tier: 'starter',
  is_active: false,
};

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function extractClaims(session: Session | null): JwtClaims {
  if (!session) return DEFAULT_CLAIMS;

  const decoded = decodeJwtPayload(session.access_token);
  const appMeta =
    (decoded?.app_metadata as Record<string, unknown> | undefined) ??
    (session.user?.app_metadata as Record<string, unknown> | undefined) ??
    {};

  return {
    tenant_id: (appMeta.tenant_id as string | null) ?? null,
    location_id: (appMeta.location_id as string | null) ?? null,
    role: ((appMeta.role as AppRole | undefined) ?? 'guest'),
    plan_tier: ((appMeta.plan_tier as PlanTier | undefined) ?? 'starter'),
    is_active: Boolean(appMeta.is_active ?? false),
  };
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [activeOperator, setActiveOperator] = useState<ActiveOperator | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isOfflineDegraded, setIsOfflineDegraded] = useState(false);
  const refreshPromiseRef = useRef<Promise<Session | null> | null>(null);

  const refreshSessionSilently = useCallback(async (): Promise<Session | null> => {
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const { data, error } = await supabase.auth.refreshSession();
        if (error) {
          // On network failure or transient 401 while offline, preserve local state and unsynced carts
          if (!navigator.onLine || error.status === 0 || error.message.toLowerCase().includes('fetch')) {
            setIsOfflineDegraded(true);
            return session;
          }
          return null;
        }
        setIsOfflineDegraded(false);
        setSession(data.session);
        return data.session;
      } catch {
        setIsOfflineDegraded(true);
        return session;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();

    refreshPromiseRef.current = promise;
    return promise;
  }, [session]);

  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setActiveOperator(null);
      } else if (nextSession) {
        setSession(nextSession);
        setIsOfflineDegraded(false);
      }
      setIsLoading(false);
    });

    const handleOnlineOrVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        void refreshSessionSilently();
      }
    };

    window.addEventListener('online', handleOnlineOrVisible);
    document.addEventListener('visibilitychange', handleOnlineOrVisible);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      window.removeEventListener('online', handleOnlineOrVisible);
      document.removeEventListener('visibilitychange', handleOnlineOrVisible);
    };
  }, [refreshSessionSilently]);

  const switchOperatorWithPin = useCallback(
    async (profileId: string, pin: string): Promise<PinVerifyResult> => {
      let activeSession = session;
      if (!activeSession) {
        activeSession = await refreshSessionSilently();
      }

      if (!activeSession) {
        return { ok: false, error: 'Device session expired. Please reconnect to sign in.' };
      }

      const invokeVerify = async (accessToken: string) =>
        supabase.functions.invoke('verify-pin', {
          body: { profile_id: profileId, pin },
          headers: { Authorization: `Bearer ${accessToken}` },
        });

      let { data, error } = await invokeVerify(activeSession.access_token);

      // Retry once after silent refresh on 401 without wiping local cart
      if (error && (error as { status?: number }).status === 401) {
        const refreshed = await refreshSessionSilently();
        if (refreshed) {
          ({ data, error } = await invokeVerify(refreshed.access_token));
        }
      }

      if (error || !data?.operator) {
        const errBody = data as {
          error?: string;
          locked_until?: string;
          attempts_remaining?: number;
        } | null;
        return {
          ok: false,
          error: errBody?.error ?? error?.message ?? 'Invalid PIN',
          lockedUntil: errBody?.locked_until ?? null,
          attemptsRemaining: errBody?.attempts_remaining,
        };
      }

      setActiveOperator({
        ...data.operator,
        audit_id: data.audit_id ?? null,
        operator_token: data.operator_token,
        expires_at: data.expires_at,
      });

      return { ok: true };
    },
    [session, refreshSessionSilently]
  );

  const lockOperator = useCallback(() => {
    setActiveOperator(null);
  }, []);

  const signOut = useCallback(async () => {
    setActiveOperator(null);
    await supabase.auth.signOut();
    setSession(null);
  }, []);

  const claims = useMemo(() => extractClaims(session), [session]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      claims,
      activeOperator,
      isLoading,
      isOfflineDegraded,
      refreshSessionSilently,
      switchOperatorWithPin,
      lockOperator,
      signOut,
    }),
    [
      session,
      claims,
      activeOperator,
      isLoading,
      isOfflineDegraded,
      refreshSessionSilently,
      switchOperatorWithPin,
      lockOperator,
      signOut,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
