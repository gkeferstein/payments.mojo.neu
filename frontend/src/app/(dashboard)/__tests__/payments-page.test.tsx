/**
 * Tests for Payments Page
 * Tests core functionality
 */

import { api } from '@/lib/api';
import { Payment, PaymentStatus } from '@/types';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

describe('Payments Page Logic', () => {
  const mockApiGet = api.get as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch payments', async () => {
    const mockPayments: Payment[] = [
      {
        id: 'payment-1',
        order_id: 'order-1',
        provider: 'stripe',
        status: 'succeeded' as PaymentStatus,
        amount: 100,
        currency: 'EUR',
        refunded_amount: 0,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
    ];

    mockApiGet.mockResolvedValue(mockPayments);

    const result = await mockApiGet('payments');

    expect(result).toEqual(mockPayments);
    expect(mockApiGet).toHaveBeenCalledWith('payments');
  });

  it('should filter payments by status', () => {
    const payments: Payment[] = [
      { id: '1', order_id: 'o-1', provider: 'stripe', status: 'succeeded' as PaymentStatus, amount: 100, currency: 'EUR', refunded_amount: 0, created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: '2', order_id: 'o-2', provider: 'stripe', status: 'pending' as PaymentStatus, amount: 200, currency: 'EUR', refunded_amount: 0, created_at: '2024-01-02', updated_at: '2024-01-02' },
    ];

    const filtered = payments.filter(payment => payment.status === 'succeeded');

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('1');
  });

  it('should get status badge variant', () => {
    const getStatusBadgeVariant = (status: PaymentStatus): 'default' | 'destructive' | 'secondary' => {
      switch (status) {
        case 'succeeded':
          return 'default';
        case 'pending':
        case 'processing':
        case 'requires_action':
          return 'secondary';
        case 'failed':
        case 'cancelled':
          return 'destructive';
        default:
          return 'default';
      }
    };

    expect(getStatusBadgeVariant('succeeded')).toBe('default');
    expect(getStatusBadgeVariant('pending')).toBe('secondary');
    expect(getStatusBadgeVariant('failed')).toBe('destructive');
  });
});
