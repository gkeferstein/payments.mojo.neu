/**
 * useStripeBalance Hook
 * 
 * Extrahiert die Stripe Balance-Logik aus dem Dashboard
 * für bessere Wartbarkeit und Wiederverwendbarkeit.
 */

import { useCallback, useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useTenant } from '@/contexts/AppContext';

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

interface UseStripeBalanceOptions {
  /** Skip fetching tenant info (use when you have it from another source) */
  skipTenantFetch?: boolean;
  /** External tenant info (if already fetched) */
  externalTenantInfo?: TenantInfo | null;
}

interface UseStripeBalanceReturn {
  /** Current balance data */
  balanceData: BalanceData | null;
  /** Loading state for balance */
  balanceLoading: boolean;
  /** Current tenant info */
  tenantInfo: TenantInfo | null;
  /** Is Stripe fully connected and enabled */
  stripeFullyComplete: boolean;
  /** Stripe onboarding was started but not completed */
  stripeOnboardingStarted: boolean;
  /** Has Stripe connected account ID */
  hasStripeAccount: boolean;
  /** Manually refresh balance */
  refreshBalance: () => Promise<void>;
  /** Manually refresh tenant info */
  refreshTenantInfo: () => Promise<void>;
}

export function useStripeBalance(options: UseStripeBalanceOptions = {}): UseStripeBalanceReturn {
  const { skipTenantFetch = false, externalTenantInfo } = options;
  const { activeTenant, isPlatformView } = useTenant();
  
  const [balanceData, setBalanceData] = useState<BalanceData | null>(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [tenantInfo, setTenantInfo] = useState<TenantInfo | null>(externalTenantInfo ?? null);

  // Get tenant ID for API calls
  const getBackendTenantId = useCallback(() => {
    if (!activeTenant || isPlatformView) return null;
    return activeTenant.id || null;
  }, [activeTenant, isPlatformView]);

  // Fetch tenant info
  const fetchTenantInfo = useCallback(async () => {
    const tenantId = getBackendTenantId();
    if (!tenantId) {
      setTenantInfo(null);
      return;
    }
    try {
      const data = await api.get<TenantInfo>(`tenants/${tenantId}`);
      setTenantInfo(data);
    } catch (error) {
      console.error('Error fetching tenant info:', error);
      setTenantInfo(null);
    }
  }, [getBackendTenantId]);

  // Fetch balance data
  const fetchBalance = useCallback(async () => {
    // Platform View: Use platform balance endpoint
    if (isPlatformView) {
      try {
        setBalanceLoading(true);
        const data = await api.get<BalanceData>(`tenants/platform/balance`);
        setBalanceData(data);
      } catch (error: unknown) {
        console.error('Error fetching platform balance:', error);
        setBalanceData(null);
      } finally {
        setBalanceLoading(false);
      }
      return;
    }

    // Normal Tenant: Must have tenant ID and Stripe Connect
    const tenantId = getBackendTenantId();
    if (!tenantId) {
      setBalanceData(null);
      return;
    }
    
    // Check tenantInfo first to avoid unnecessary 404 requests
    if (!tenantInfo?.stripe_connected_account_id) {
      setBalanceData(null);
      return;
    }
    
    try {
      setBalanceLoading(true);
      const data = await api.get<BalanceData>(`tenants/${tenantId}/balance`);
      setBalanceData(data);
    } catch (error: unknown) {
      // NO_STRIPE_ACCOUNT is expected when Stripe is not yet connected
      const errorCode = (error as { data?: { error?: { code?: string } } })?.data?.error?.code;
      const statusCode = (error as { status?: number })?.status;
      if (errorCode !== 'NO_STRIPE_ACCOUNT' && statusCode !== 404) {
        console.error('Error fetching balance:', error);
      }
      setBalanceData(null);
    } finally {
      setBalanceLoading(false);
    }
  }, [getBackendTenantId, tenantInfo?.stripe_connected_account_id, isPlatformView]);

  // Fetch tenant info when tenant changes (if not skipped)
  useEffect(() => {
    if (!skipTenantFetch && activeTenant?.id) {
      fetchTenantInfo();
    }
  }, [activeTenant?.id, skipTenantFetch, fetchTenantInfo]);

  // Update from external tenant info
  useEffect(() => {
    if (externalTenantInfo !== undefined) {
      setTenantInfo(externalTenantInfo);
    }
  }, [externalTenantInfo]);

  // Fetch balance when tenant info changes and has Stripe account
  useEffect(() => {
    if (isPlatformView && !balanceData && !balanceLoading) {
      fetchBalance();
    } else if (!isPlatformView && tenantInfo?.stripe_connected_account_id && !balanceData && !balanceLoading) {
      fetchBalance();
    }
  }, [tenantInfo?.stripe_connected_account_id, isPlatformView, balanceData, balanceLoading, fetchBalance]);

  // Computed values
  const stripeStatus = tenantInfo?.stripe_onboarding_status;
  const stripeFullyComplete = Boolean(
    stripeStatus?.details_submitted && 
    stripeStatus?.charges_enabled && 
    stripeStatus?.payouts_enabled
  );
  const hasStripeAccount = Boolean(tenantInfo?.stripe_connected_account_id);
  const stripeOnboardingStarted = hasStripeAccount && !stripeFullyComplete;

  return {
    balanceData,
    balanceLoading,
    tenantInfo,
    stripeFullyComplete,
    stripeOnboardingStarted,
    hasStripeAccount,
    refreshBalance: fetchBalance,
    refreshTenantInfo: fetchTenantInfo,
  };
}

