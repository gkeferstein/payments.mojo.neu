/**
 * usePayments Hook Tests
 */

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { usePayments } from '../usePayments';
import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: { get: jest.fn() },
}));

jest.mock('@/contexts/AppContext', () => ({
  useAuth: () => ({
    user: { id: 'user_123' },
    isLoading: false,
  }),
}));

jest.mock('@/contexts/TenantContext', () => ({
  useTenant: () => ({
    activeTenant: { id: 'tenant_123' },
    isLoading: false,
  }),
}));

describe('usePayments', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it('sollte Payments erfolgreich laden', async () => {
    const mockPayments = [
      { id: 'payment_1', status: 'succeeded', amount: 100 },
      { id: 'payment_2', status: 'pending', amount: 50 },
    ];

    (api.get as jest.Mock).mockResolvedValueOnce(mockPayments);

    const { result } = renderHook(() => usePayments(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockPayments);
  });

  it('sollte leeres Array bei API-Fehler behandeln', async () => {
    (api.get as jest.Mock).mockRejectedValueOnce(new Error('API Error'));

    const { result } = renderHook(() => usePayments(), { wrapper });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
  });
});
