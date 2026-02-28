/**
 * useEntityQuery - Generic Hook Factory
 * DRY: Eliminiert Duplikation zwischen useOrders, usePayments etc.
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';

interface UseEntityQueryOptions<T> {
  queryKey: string;
  endpoint: string;
  staleTime?: number;
  enabled?: boolean;
  select?: (data: T[]) => T[];
}

/**
 * Generic hook factory for entity queries with tenant isolation
 */
export function useEntityQuery<T>({
  queryKey,
  endpoint,
  staleTime = 30 * 1000,
  enabled = true,
  select,
}: UseEntityQueryOptions<T>) {
  const { user, isLoading: authLoading } = useAuth();
  const { activeTenant, isLoading: tenantLoading } = useTenant();
  const appLoading = authLoading || tenantLoading;

  return useQuery({
    queryKey: [queryKey, activeTenant?.id],
    queryFn: async () => {
      const data = await api.get<T[]>(endpoint);
      return Array.isArray(data) ? data : [];
    },
    enabled: !!user && !!activeTenant && !appLoading && enabled,
    staleTime,
    select,
  });
}

/**
 * Generic hook factory for single entity queries by ID
 */
export function useEntityByIdQuery<T>({
  queryKey,
  endpoint,
  id,
  staleTime = 30 * 1000,
  enabled = true,
}: {
  queryKey: string;
  endpoint: string;
  id: string | undefined;
  staleTime?: number;
  enabled?: boolean;
}) {
  const { user, isLoading: authLoading } = useAuth();
  const { activeTenant, isLoading: tenantLoading } = useTenant();
  const appLoading = authLoading || tenantLoading;

  return useQuery({
    queryKey: [queryKey, id, activeTenant?.id],
    queryFn: async () => {
      if (!id) return null;
      return api.get<T>(`${endpoint}/${id}`);
    },
    enabled: !!user && !!activeTenant && !appLoading && !!id && enabled,
    staleTime,
  });
}
