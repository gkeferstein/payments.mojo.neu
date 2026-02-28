/**
 * useOrders Hook Tests
 * 
 * Testet den Orders-Hook mit React Query
 */

import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useOrders } from '../useOrders';
import { api } from '@/lib/api';

// Mock API
jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

// Mock Contexts
jest.mock('@/contexts/AppContext', () => ({
  useAuth: () => ({
    user: { id: 'user_123', email: 'test@example.com' },
    isLoading: false,
  }),
}));

jest.mock('@/contexts/TenantContext', () => ({
  useTenant: () => ({
    activeTenant: { id: 'tenant_123', name: 'Test Tenant' },
    isLoading: false,
  }),
}));

describe('useOrders', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });
    jest.clearAllMocks();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  it('sollte Orders erfolgreich laden', async () => {
    const mockOrders = [
      { id: 'order_1', status: 'completed', grand_total: 100 },
      { id: 'order_2', status: 'pending', grand_total: 50 },
    ];

    (api.get as jest.Mock).mockResolvedValueOnce(mockOrders);

    const { result } = renderHook(() => useOrders(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(mockOrders);
    expect(api.get).toHaveBeenCalledWith('orders');
  });

  it('sollte bei API-Fehler isError setzen', async () => {
    (api.get as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

    const { result } = renderHook(() => useOrders(), { wrapper });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });

  it('sollte leeres Array bei leerer Response zurückgeben', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce(null);

    const { result } = renderHook(() => useOrders(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([]);
  });

  it('sollte Query-Key mit Tenant-ID verwenden', async () => {
    (api.get as jest.Mock).mockResolvedValueOnce([]);

    renderHook(() => useOrders(), { wrapper });

    await waitFor(() => {
      expect(queryClient.getQueryState(['orders', 'tenant_123'])).toBeDefined();
    });
  });
});
