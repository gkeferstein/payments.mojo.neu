/**
 * React Query Hook für Kunden-Daten
 * 
 * KISS: React Query mit Caching statt useState + useEffect
 */

import { useQuery } from '@tanstack/react-query';
import { useOrganization } from '@clerk/nextjs';
import { api } from '@/lib/api';
import { Customer } from '@/types';

// ============================================================================
// Query Keys
// ============================================================================

export const customerKeys = {
  all: ['customers'] as const,
  list: (tenantId: string, search?: string) => 
    [...customerKeys.all, 'list', tenantId, search || ''] as const,
  detail: (tenantId: string, customerId: string) => 
    [...customerKeys.all, 'detail', tenantId, customerId] as const,
};

// ============================================================================
// Hooks
// ============================================================================

/**
 * Hook für Kundenliste
 * 
 * Cached für 30 Sekunden (dynamic data)
 */
export function useCustomers(search?: string) {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: customerKeys.list(tenantId || 'none', search),
    queryFn: async (): Promise<Customer[]> => {
      if (!tenantId) return [];
      const params = search ? `?search=${encodeURIComponent(search)}` : '';
      const data = await api.get<Customer[]>(`customers${params}`);
      return Array.isArray(data) ? data : [];
    },
    enabled: isLoaded && !!tenantId,
    staleTime: 30 * 1000, // 30 Sekunden
  });
}

/**
 * Hook für einzelnen Kunden
 */
export function useCustomer(customerId: string) {
  const { organization, isLoaded } = useOrganization();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: customerKeys.detail(tenantId || 'none', customerId),
    queryFn: async (): Promise<Customer | null> => {
      if (!tenantId || !customerId) return null;
      return api.get<Customer>(`customers/${customerId}`);
    },
    enabled: isLoaded && !!tenantId && !!customerId,
    staleTime: 60 * 1000, // 1 Minute
  });
}
