/**
 * React Query Hooks für Statements-Daten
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

export interface StatementSummary {
  period: string;
  period_display: string;
  gross_revenue: number;
  platform_fee_total: number;
  net_payout: number;
  transaction_count: number;
  status: string;
  pdf_available: boolean;
}

export interface CurrentMonthData {
  gross_revenue: number;
  platform_fee_total: number;
  net_payout: number;
  transaction_count: number;
  days_remaining: number;
  fee_rate: string;
  currency: string;
}

export interface BalanceAmount {
  amount: number;
  currency: string;
}

export interface UpcomingPayout {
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

export interface OnboardingStatus {
  charges_enabled: boolean;
  payouts_enabled: boolean;
  details_submitted: boolean;
  currently_due?: string[];
  eventually_due?: string[];
}

// ============================================================================
// Query Keys
// ============================================================================

export const statementsKeys = {
  all: ['statements'] as const,
  list: (tenantId: string) => [...statementsKeys.all, 'list', tenantId] as const,
  current: (tenantId: string) => [...statementsKeys.all, 'current', tenantId] as const,
  balance: (tenantId: string) => [...statementsKeys.all, 'balance', tenantId] as const,
  onboarding: (tenantId: string) => [...statementsKeys.all, 'onboarding', tenantId] as const,
};

// ============================================================================
// Hooks
// ============================================================================

/**
 * Hook für Statements-Liste
 * Filtert Statements, sodass nur die seit dem Stripe-Onboarding angezeigt werden
 */
export function useStatements() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  // Backend filtert bereits - wir müssen hier nicht nochmal filtern
  // Aber wir können die Filterung als Fallback behalten
  return useQuery({
    queryKey: statementsKeys.list(tenantId || 'none'),
    queryFn: async (): Promise<StatementSummary[]> => {
      // Backend filtert bereits - einfach Daten zurückgeben
      const data = await api.get<StatementSummary[]>('statements');
      return data || [];
    },
    enabled: isLoaded && (!!tenantId || isPlatformView),
    staleTime: 60 * 1000, // 1 Minute
    gcTime: 5 * 60 * 1000, // 5 Minuten
  });
}

/**
 * Hook für Current Month Data
 */
export function useCurrentMonth() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: statementsKeys.current(tenantId || 'none'),
    queryFn: async (): Promise<CurrentMonthData | null> => {
      try {
        return await api.get<CurrentMonthData>('statements/current');
      } catch {
        return null;
      }
    },
    enabled: isLoaded && (!!tenantId || isPlatformView),
    staleTime: 60 * 1000, // 1 Minute
  });
}

/**
 * Hook für Balance Data (Stripe)
 * Prüft zuerst, ob Tenant existiert, um unnötige 404-Fehler zu vermeiden
 */
export function useBalance() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  // Prüfe zuerst, ob Tenant existiert, bevor wir den Balance-Request machen
  // Dies vermeidet unnötige 404-Fehler in der Konsole
  const _tenantQuery = useQuery({
    queryKey: ['tenant', tenantId],
    queryFn: async () => {
      if (!tenantId) return null;
      try {
        return await api.get(`tenants/${tenantId}`);
      } catch (error: unknown) {
        // Wenn Tenant nicht existiert (SETUP_REQUIRED), geben wir null zurück
        const errorCode = (error as { data?: { error?: { code?: string } }; error?: { code?: string } })?.data?.error?.code || (error as { error?: { code?: string } })?.error?.code;
        if (errorCode === 'SETUP_REQUIRED' || (error as { status?: number })?.status === 404) {
          return null;
        }
        throw error;
      }
    },
    enabled: isLoaded && !!tenantId && !isPlatformView,
    staleTime: 5 * 60 * 1000, // 5 Minuten - Tenant-Info ändert sich selten
    retry: false,
  });

  return useQuery({
    queryKey: statementsKeys.balance(tenantId || 'none'),
    queryFn: async (): Promise<BalanceData | null> => {
      if (!tenantId) return null;
      
      // Wenn kein Tenant existiert (null), mache keinen Balance-Request
      if (_tenantQuery.data === null) {
        return null;
      }
      
      // Wenn Tenant existiert, aber kein Stripe-Konto hat, mache auch keinen Request
      const tenantInfo = _tenantQuery.data as { stripe_connected_account_id?: string } | null;
      if (!tenantInfo?.stripe_connected_account_id) {
        return null;
      }
      
      try {
        return await api.get<BalanceData>(`tenants/${tenantId}/balance`);
      } catch (error: unknown) {
        // 404 oder NO_STRIPE_ACCOUNT ist erwartet wenn Stripe nicht verbunden ist - nicht als Error behandeln
        const errorObj = error as { status?: number; data?: { error?: { code?: string } }; error?: { code?: string } } | null;
        const status = errorObj?.status;
        const errorCode = errorObj?.data?.error?.code || errorObj?.error?.code;
        
        if (status === 404 || errorCode === 'NO_STRIPE_ACCOUNT' || errorCode === 'SETUP_REQUIRED') {
          return null; // Nicht als Error behandeln - einfach null zurückgeben
        }
        throw error; // Andere Errors weiterwerfen
      }
    },
    enabled: isLoaded && !!tenantId && !isPlatformView && _tenantQuery.data !== undefined && _tenantQuery.data !== null,
    staleTime: 30 * 1000, // 30 Sekunden - Balance ändert sich häufig
    retry: false, // Kein Retry - 404 ist erwartet wenn Stripe nicht verbunden ist
  });
}

/**
 * Hook für Onboarding Status (Stripe)
 */
export function useOnboardingStatus() {
  const { organization, isLoaded } = useOrganization();
  const { isPlatformView } = useTenant();
  const tenantId = organization?.id;

  return useQuery({
    queryKey: statementsKeys.onboarding(tenantId || 'none'),
    queryFn: async (): Promise<OnboardingStatus | null> => {
      if (!tenantId) return null;
      
      try {
        return await api.get<OnboardingStatus>(`tenants/${tenantId}/status`);
      } catch {
        return null;
      }
    },
    enabled: isLoaded && !!tenantId && !isPlatformView,
    staleTime: 5 * 60 * 1000, // 5 Minuten - Onboarding Status ändert sich selten
  });
}
