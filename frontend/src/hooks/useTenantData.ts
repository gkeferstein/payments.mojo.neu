/**
 * React Query Hook für Tenant-Daten
 * 
 * Ersetzt useDemoData und andere tenant-spezifische API-Calls
 * Caching über React Query
 */

import { useQuery } from '@tanstack/react-query';
import { useOrganization } from '@clerk/nextjs';
import { api } from '@/lib/api';

// ============================================================================
// Types
// ============================================================================

interface TenantStatus {
  tenant: {
    id: string;
    name: string;
    status: 'pending' | 'onboarding' | 'active' | 'restricted';
    platform_fee_percent: number;
    stripe_connected_account_id: string | null;
  } | null;
  setup_required?: boolean;
  onboarding_status: {
    charges_enabled: boolean;
    payouts_enabled: boolean;
    details_submitted: boolean;
  } | null;
  demo_data: {
    hasDemoData: boolean;
    demoOrderCount: number;
    demoCustomerCount: number;
    demoRevenue: number;
  } | null;
}

// ============================================================================
// Query Keys
// ============================================================================

export const tenantKeys = {
  all: ['tenant'] as const,
  status: (tenantId: string) => [...tenantKeys.all, 'status', tenantId] as const,
  channels: (tenantId: string) => [...tenantKeys.all, 'channels', tenantId] as const,
};

// ============================================================================
// Hooks
// ============================================================================

/**
 * Hook für Tenant-Status (Demo-Daten, Stripe-Status, etc.)
 * 
 * Cached für 5 Minuten (static data)
 */
export function useTenantStatus() {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: tenantKeys.status(tenantId || 'none'),
    queryFn: async (): Promise<TenantStatus> => {
      if (!tenantId) {
        return {
          tenant: null,
          setup_required: false,
          onboarding_status: null,
          demo_data: null,
        };
      }
      return api.get<TenantStatus>(`/tenants/${tenantId}/status`);
    },
    enabled: isLoaded && !!tenantId,
    staleTime: 5 * 60 * 1000, // 5 Minuten
    gcTime: 10 * 60 * 1000, // 10 Minuten im Cache
  });
}

/**
 * Hook für Channel-Konfigurationen
 */
export function useTenantChannels() {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: tenantKeys.channels(tenantId || 'none'),
    queryFn: async () => {
      if (!tenantId) return [];
      return api.get<Array<{
        channel: string;
        enabled?: boolean;
        api_key?: string;
        base_url?: string;
      }>>(`/tenants/${tenantId}/channels`);
    },
    enabled: isLoaded && !!tenantId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Kombinierter Hook für Demo-Daten (Ersatz für useDemoData)
 * 
 * KISS: Nutzt React Query Caching statt eigenem State
 */
export function useDemoStatus() {
  const { data: tenantStatus, isLoading, error } = useTenantStatus();

  const hasStripeAccount = 
    tenantStatus?.tenant?.stripe_connected_account_id != null;

  const setupRequired = tenantStatus?.setup_required === true;

  const tenantState = tenantStatus?.tenant?.status ?? null;

  const hasDemoData = tenantStatus?.demo_data?.hasDemoData ?? false;
  const demoOrderCount = tenantStatus?.demo_data?.demoOrderCount ?? 0;
  const demoCustomerCount = tenantStatus?.demo_data?.demoCustomerCount ?? 0;

  return {
    isLoading,
    error,
    hasStripeAccount,
    setupRequired,
    tenantStatus: tenantState,
    hasDemoData,
    demoOrderCount,
    demoCustomerCount,
  };
}
