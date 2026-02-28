/**
 * Tests for useStripeBalance Hook
 */

import { renderHook, waitFor, act } from '@testing-library/react';
import { useStripeBalance } from '../useStripeBalance';
import { useTenant } from '@/contexts/AppContext';
import { api } from '@/lib/api';

jest.mock('@/contexts/AppContext');
jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

describe('useStripeBalance', () => {
  const mockUseTenant = useTenant as jest.Mock;
  const mockApiGet = api.get as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    mockUseTenant.mockReturnValue({
      activeTenant: { id: 'tenant-1', type: 'organization' },
      isPlatformView: false,
    });
  });

  it('should return initial state', () => {
    const { result } = renderHook(() => useStripeBalance());

    expect(result.current.balanceData).toBeNull();
    expect(result.current.balanceLoading).toBe(false);
    expect(result.current.tenantInfo).toBeNull();
    expect(result.current.stripeFullyComplete).toBe(false);
    expect(result.current.stripeOnboardingStarted).toBe(false);
    expect(result.current.hasStripeAccount).toBe(false);
  });

  it('should fetch tenant info when tenant is available', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    mockApiGet.mockResolvedValue(mockTenantInfo);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    expect(mockApiGet).toHaveBeenCalledWith('tenants/tenant-1');
    expect(result.current.tenantInfo).toMatchObject(mockTenantInfo);
  });

  it('should fetch balance when tenant has Stripe account', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    const mockBalance = {
      balance: {
        available: [{ amount: 1000, currency: 'EUR' }],
        pending: [{ amount: 500, currency: 'EUR' }],
      },
      upcoming_payouts: [],
    };

    mockApiGet
      .mockResolvedValueOnce(mockTenantInfo)
      .mockResolvedValueOnce(mockBalance);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    await waitFor(() => {
      expect(result.current.balanceData).not.toBeNull();
    });

    expect(mockApiGet).toHaveBeenCalledWith('tenants/tenant-1/balance');
    expect(result.current.balanceData).toMatchObject(mockBalance);
  });

  it('should not fetch balance when tenant has no Stripe account', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: null,
      status: 'active',
    };

    mockApiGet.mockResolvedValue(mockTenantInfo);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    // Should not call balance endpoint
    expect(mockApiGet).not.toHaveBeenCalledWith(
      expect.stringContaining('/balance')
    );
    expect(result.current.balanceData).toBeNull();
  });

  it('should fetch platform balance for platform view', async () => {
    mockUseTenant.mockReturnValue({
      activeTenant: { id: 'platform', type: 'platform' },
      isPlatformView: true,
    });

    const mockBalance = {
      balance: {
        available: [{ amount: 10000, currency: 'EUR' }],
        pending: [{ amount: 2000, currency: 'EUR' }],
      },
      upcoming_payouts: [],
    };

    mockApiGet.mockResolvedValue(mockBalance);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.balanceData).not.toBeNull();
    });

    expect(mockApiGet).toHaveBeenCalledWith('tenants/platform/balance');
    expect(result.current.balanceData).toMatchObject(mockBalance);
  });

  it('should use external tenant info when provided', () => {
    const externalTenantInfo = {
      id: 'tenant-1',
      name: 'External Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    const { result } = renderHook(() =>
      useStripeBalance({ externalTenantInfo })
    );

    expect(result.current.tenantInfo).toMatchObject(externalTenantInfo);
  });

  it('should skip tenant fetch when skipTenantFetch is true', () => {
    renderHook(() => useStripeBalance({ skipTenantFetch: true }));

    expect(mockApiGet).not.toHaveBeenCalled();
  });

  it('should calculate stripeFullyComplete correctly', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      stripe_onboarding_status: {
        charges_enabled: true,
        payouts_enabled: true,
        details_submitted: true,
      },
      status: 'active',
    };

    mockApiGet.mockResolvedValue(mockTenantInfo);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    expect(result.current.stripeFullyComplete).toBe(true);
  });

  it('should calculate stripeOnboardingStarted correctly', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      stripe_onboarding_status: {
        charges_enabled: false,
        payouts_enabled: false,
        details_submitted: false,
      },
      status: 'active',
    };

    mockApiGet.mockResolvedValue(mockTenantInfo);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    expect(result.current.hasStripeAccount).toBe(true);
    expect(result.current.stripeFullyComplete).toBe(false);
    expect(result.current.stripeOnboardingStarted).toBe(true);
  });

  it('should handle API errors gracefully', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    mockApiGet.mockRejectedValue(new Error('API Error'));

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).toBeNull();
    });

    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('should handle balance fetch errors gracefully', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    mockApiGet
      .mockResolvedValueOnce(mockTenantInfo)
      .mockRejectedValueOnce(new Error('Balance Error'));

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    await waitFor(() => {
      expect(result.current.balanceData).toBeNull();
    });

    expect(consoleErrorSpy).toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('should not log error for NO_STRIPE_ACCOUNT error', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    const error = {
      data: {
        error: {
          code: 'NO_STRIPE_ACCOUNT',
        },
      },
    };

    mockApiGet
      .mockResolvedValueOnce(mockTenantInfo)
      .mockRejectedValueOnce(error);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    await waitFor(() => {
      expect(result.current.balanceData).toBeNull();
    });

    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('should provide refreshBalance function', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    const mockBalance = {
      balance: {
        available: [{ amount: 1000, currency: 'EUR' }],
        pending: [],
      },
      upcoming_payouts: [],
    };

    mockApiGet
      .mockResolvedValueOnce(mockTenantInfo)
      .mockResolvedValueOnce(mockBalance)
      .mockResolvedValueOnce(mockBalance);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.balanceData).not.toBeNull();
    });

    await act(async () => {
      await result.current.refreshBalance();
    });

    expect(mockApiGet).toHaveBeenCalledTimes(3);
  });

  it('should provide refreshTenantInfo function', async () => {
    const mockTenantInfo = {
      id: 'tenant-1',
      name: 'Test Tenant',
      stripe_connected_account_id: 'acct_123',
      status: 'active',
    };

    mockApiGet.mockResolvedValue(mockTenantInfo);

    const { result } = renderHook(() => useStripeBalance());

    await waitFor(() => {
      expect(result.current.tenantInfo).not.toBeNull();
    });

    await act(async () => {
      await result.current.refreshTenantInfo();
    });

    expect(mockApiGet).toHaveBeenCalledWith('tenants/tenant-1');
    // May be called more than once due to useEffect
    expect(mockApiGet).toHaveBeenCalled();
  });

  it('should return null for tenant info when no active tenant', () => {
    mockUseTenant.mockReturnValue({
      activeTenant: null,
      isPlatformView: false,
    });

    const { result } = renderHook(() => useStripeBalance());

    expect(result.current.tenantInfo).toBeNull();
    expect(mockApiGet).not.toHaveBeenCalled();
  });
});
