/**
 * React Query Hooks für Dashboard-Daten
 * 
 * MOJO Standard: React Query für alle Daten, Clerk für Auth.
 * Ersetzt useState + useEffect Patterns.
 */

import { useQuery } from '@tanstack/react-query';
import { useOrganization } from '@clerk/nextjs';
import { api } from '@/lib/api';
import { useTenant } from '@/contexts/TenantContext';

// ============================================================================
// Types
// ============================================================================

export interface DashboardStats {
  totalOrders: number;
  totalPayments: number;
  totalRevenue: number;
  todayRevenue: number;
  todayOrders: number;
}

interface StripeOnboardingStatus {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due?: string[];
  eventually_due?: string[];
}

export interface TenantInfo {
  id: string;
  name: string;
  stripe_connected_account_id?: string;
  stripe_onboarding_status?: StripeOnboardingStatus;
  status: string;
}

interface BalanceAmount {
  amount: number;
  currency: string;
}

interface UpcomingPayout {
  id: string;
  amount: number;
  currency: string;
  arrival_date: string;
  status: string;
}

export interface BalanceData {
  balance: {
    available: BalanceAmount[];
    pending: BalanceAmount[];
  };
  upcoming_payouts: UpcomingPayout[];
}

interface DashboardCompleteData {
  stats: DashboardStats;
  tenant: TenantInfo | null;
  balance: BalanceData | null;
}

// ============================================================================
// Query Keys
// ============================================================================

export const dashboardKeys = {
  all: ['dashboard'] as const,
  stats: (tenantId: string) => [...dashboardKeys.all, 'stats', tenantId] as const,
  tenant: (tenantId: string) => [...dashboardKeys.all, 'tenant', tenantId] as const,
  balance: (tenantId: string) => [...dashboardKeys.all, 'balance', tenantId] as const,
  complete: (tenantId: string) => [...dashboardKeys.all, 'complete', tenantId] as const,
};

// ============================================================================
// Hooks
// ============================================================================

/**
 * Combined hook for all dashboard data
 * Uses the optimized dashboard-complete endpoint
 */
export function useDashboardComplete() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: dashboardKeys.complete(tenantId || 'none'),
    queryFn: async (): Promise<DashboardCompleteData> => {
      // Try combined endpoint first
      try {
        return await api.get<DashboardCompleteData>('stats/dashboard-complete');
      } catch {
        // Fallback: Load separately
        const [stats, tenant] = await Promise.all([
          api.get<DashboardStats>('stats/dashboard'),
          tenantId ? api.get<TenantInfo>(`tenants/${tenantId}`).catch(() => null) : null,
        ]);

        let balance: BalanceData | null = null;
        if (tenant?.stripe_connected_account_id) {
          try {
            balance = await api.get<BalanceData>(`tenants/${tenantId}/balance`);
          } catch {
            // Ignore balance errors
          }
        }

        return {
          stats: stats || { totalOrders: 0, totalPayments: 0, totalRevenue: 0, todayRevenue: 0, todayOrders: 0 },
          tenant,
          balance,
        };
      }
    },
    enabled: isLoaded && (!!tenantId || isPlatformView),
    staleTime: 60 * 1000, // 1 Minute - Dashboard Stats sind dynamic
    gcTime: 5 * 60 * 1000, // 5 Minuten im Cache
  });
}

/**
 * Hook for Dashboard Stats only
 */
export function useDashboardStats() {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: dashboardKeys.stats(tenantId || 'none'),
    queryFn: async (): Promise<DashboardStats> => {
      const data = await api.get<DashboardStats>('stats/dashboard');
      return {
        totalOrders: data.totalOrders || 0,
        totalPayments: data.totalPayments || 0,
        totalRevenue: data.totalRevenue || 0,
        todayRevenue: data.todayRevenue || 0,
        todayOrders: data.todayOrders || 0,
      };
    },
    enabled: isLoaded,
    staleTime: 60 * 1000,
  });
}

/**
 * Hook for Tenant Info
 */
export function useTenantInfo() {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: dashboardKeys.tenant(tenantId || 'none'),
    queryFn: async (): Promise<TenantInfo | null> => {
      if (!tenantId) return null;
      return api.get<TenantInfo>(`tenants/${tenantId}`);
    },
    enabled: isLoaded && !!tenantId,
    staleTime: 5 * 60 * 1000, // 5 Minuten - static data
  });
}

/**
 * Hook for Balance Data
 */
export function useBalanceData(stripeAccountId?: string | null) {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: dashboardKeys.balance(tenantId || 'platform'),
    queryFn: async (): Promise<BalanceData | null> => {
      if (isPlatformView) {
        return api.get<BalanceData>('tenants/platform/balance');
      }
      if (!tenantId || !stripeAccountId) return null;
      return api.get<BalanceData>(`tenants/${tenantId}/balance`);
    },
    enabled: isLoaded && (isPlatformView || (!!tenantId && !!stripeAccountId)),
    staleTime: 60 * 1000, // 1 Minute
    retry: false, // Don't retry on error (404 for no Stripe)
  });
}
