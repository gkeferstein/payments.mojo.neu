/**
 * React Query Hooks für Stats-Daten
 * 
 * MOJO Standard: React Query für alle Daten, Clerk für Auth.
 * Ersetzt useState + useEffect Patterns.
 */

import { useQuery } from '@tanstack/react-query';
import { useOrganization } from '@clerk/nextjs';
import { api } from '@/lib/api';
import { useTenant } from '@/contexts/TenantContext';
import { subDays, subMonths, subYears, startOfDay, endOfDay } from 'date-fns';

// ============================================================================
// Types
// ============================================================================

export type TimeRange = '7d' | '30d' | '90d' | '12m' | 'all';

export interface StatusDataPoint {
  status: string;
  count: number;
  revenue: number;
}

// Extended PaymentStats interface - matches backend response
export interface PaymentStats {
  summary: {
    total_revenue: number;
    total_count: number;
    avg_amount: number;
    success_rate?: number;
    average_amount?: number; // Alias
    currency?: string;
  };
  comparison?: {
    revenue: number;
    count: number;
    avg_amount: number;
    change_percentage: number;
  };
  timeline: Array<{
    date: string;
    revenue: number;
    count: number;
  }>;
  timeline_previous?: Array<{
    date: string;
    revenue: number;
    count: number;
  }>;
  by_provider?: Array<{
    name: string;
    revenue: number;
    count: number;
  }>;
  by_channel: Array<{
    name?: string;
    channel?: string;
    revenue: number;
    count: number;
  }>;
  by_status?: StatusDataPoint[];
  status_breakdown?: StatusDataPoint[];
  channel_breakdown?: Array<{
    channel: string;
    revenue: number;
    count: number;
  }>;
  by_weekday?: Array<{
    name: string;
    revenue: number;
    count: number;
  }>;
}

export interface MonthComparisonData {
  comparison: {
    current_month: number;
    previous_month: number;
    change_percent: number;
    change_amount: number;
  };
  days_remaining: number;
  days_in_month: number;
  current_day: number;
}

// ============================================================================
// Query Keys
// ============================================================================

export const statsKeys = {
  all: ['stats'] as const,
  payments: (tenantId: string, params: Record<string, string>) => 
    [...statsKeys.all, 'payments', tenantId, params] as const,
  allTime: (tenantId: string) => 
    [...statsKeys.all, 'allTime', tenantId] as const,
  last3Months: (tenantId: string, channel: string) => 
    [...statsKeys.all, 'last3Months', tenantId, channel] as const,
};

// ============================================================================
// Helper Functions
// ============================================================================

function getDateRange(timeRange: TimeRange) {
  const now = new Date();
  let fromDate: Date;

  switch (timeRange) {
    case '7d':
      fromDate = subDays(now, 7);
      break;
    case '30d':
      fromDate = subDays(now, 30);
      break;
    case '90d':
      fromDate = subDays(now, 90);
      break;
    case '12m':
      fromDate = subMonths(now, 12);
      break;
    default:
      fromDate = subYears(now, 10);
  }

  return {
    from_date: startOfDay(fromDate).toISOString(),
    to_date: endOfDay(now).toISOString(),
    group_by: timeRange === '12m' ? 'month' : timeRange === '90d' ? 'week' : 'day',
  };
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Hook für Payment Stats mit Filtern
 */
export function usePaymentStats(timeRange: TimeRange, selectedChannel: string = 'all') {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  const dateRange = getDateRange(timeRange);

  const params: Record<string, string> = {
    from_date: dateRange.from_date,
    to_date: dateRange.to_date,
    group_by: dateRange.group_by,
  };

  if (selectedChannel !== 'all') {
    params.channels = selectedChannel;
  }

  return useQuery({
    queryKey: statsKeys.payments(tenantId || 'none', params),
    queryFn: async (): Promise<PaymentStats> => {
      return api.get<PaymentStats>('stats/payments', { params });
    },
    enabled: isLoaded && (!!tenantId || isPlatformView),
    staleTime: 60 * 1000, // 1 Minute - Stats sind dynamic
    gcTime: 5 * 60 * 1000, // 5 Minuten im Cache
  });
}

/**
 * Hook für All-Time Stats
 */
export function useAllTimeStats() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: statsKeys.allTime(tenantId || 'none'),
    queryFn: async (): Promise<PaymentStats | null> => {
      try {
        return await api.get<PaymentStats>('stats/payments', { 
          params: { group_by: 'month' } 
        });
      } catch {
        return null;
      }
    },
    enabled: isLoaded && (!!tenantId || isPlatformView),
    staleTime: 5 * 60 * 1000, // 5 Minuten - allTime ändert sich selten
  });
}

/**
 * Hook für Last 3 Months Stats (nur für Vergleich)
 */
export function useLast3MonthsStats(selectedChannel: string = 'all', enabled: boolean = false) {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: statsKeys.last3Months(tenantId || 'none', selectedChannel),
    queryFn: async (): Promise<PaymentStats[]> => {
      if (!enabled) return [];

      const now = new Date();
      const promises = [];

      for (let i = 1; i <= 3; i++) {
        const monthDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        
        const monthParams: Record<string, string> = {
          from_date: startOfDay(monthDate).toISOString(),
          to_date: endOfDay(monthEnd).toISOString(),
        };
        
        if (selectedChannel !== 'all') {
          monthParams.channels = selectedChannel;
        }
        
        promises.push(
          api.get<PaymentStats>('stats/payments', { params: monthParams }).catch(() => null)
        );
      }

      const results = await Promise.all(promises);
      return results.filter(Boolean) as PaymentStats[];
    },
    enabled: isLoaded && (!!tenantId || isPlatformView) && enabled,
    staleTime: 5 * 60 * 1000, // 5 Minuten
  });
}
