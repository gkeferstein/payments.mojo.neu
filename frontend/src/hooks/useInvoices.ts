/**
 * useInvoices Hook
 * React Query Hook für Invoice-Daten mit optionalem Status-Filter.
 */

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AppContext';
import { useTenant } from '@/contexts/TenantContext';

export interface Invoice {
  id: string;
  invoice_number: string;
  order_id: string;
  customer_id?: string;
  tenant_id?: string;
  status: string;
  subtotal: number;
  tax_total: number;
  grand_total: number;
  currency: string;
  due_date?: string;
  paid_at?: string;
  issued_at?: string;
  created_at: string;
  updated_at: string;
  metadata?: Record<string, any>;
}

/**
 * Fetch all invoices with optional status filter.
 * Uses React Query for caching, deduplication, and background refetching.
 */
export function useInvoices(statusFilter?: string) {
  const { user, isLoading: authLoading } = useAuth();
  const { activeTenant, isLoading: tenantLoading } = useTenant();
  const appLoading = authLoading || tenantLoading;

  return useQuery({
    queryKey: ['invoices', activeTenant?.id, statusFilter],
    queryFn: async () => {
      const params = statusFilter ? `?status=${statusFilter}` : '';
      const data = await api.get<Invoice[]>(`invoices${params}`);
      return Array.isArray(data) ? data : [];
    },
    enabled: !!user && !!activeTenant && !appLoading,
    staleTime: 30 * 1000, // 30 seconds
  });
}

/**
 * Fetch a single invoice by ID.
 */
export function useInvoice(id: string | undefined) {
  const { user, isLoading: authLoading } = useAuth();
  const { activeTenant, isLoading: tenantLoading } = useTenant();
  const appLoading = authLoading || tenantLoading;

  return useQuery({
    queryKey: ['invoice', id, activeTenant?.id],
    queryFn: async () => {
      if (!id) return null;
      return api.get<Invoice>(`invoices/${id}`);
    },
    enabled: !!user && !!activeTenant && !appLoading && !!id,
    staleTime: 30 * 1000,
  });
}
