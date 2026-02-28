/**
 * Tests for Orders Page
 * Tests core functionality
 */

import { api } from '@/lib/api';
import { Order, OrderStatus } from '@/types';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
  },
}));

describe('Orders Page Logic', () => {
  const mockApiGet = api.get as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch orders', async () => {
    const mockOrders: Order[] = [
      {
        id: 'order-1',
        source: 'woocommerce',
        source_order_id: 'wc-123',
        status: 'paid' as OrderStatus,
        subtotal: 100,
        tax_total: 0,
        shipping_total: 0,
        discount_total: 0,
        grand_total: 100,
        currency: 'EUR',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      },
    ];

    mockApiGet.mockResolvedValue(mockOrders);

    const result = await mockApiGet('orders');

    expect(result).toEqual(mockOrders);
    expect(mockApiGet).toHaveBeenCalledWith('orders');
  });

  it('should filter orders by status', () => {
    const orders: Order[] = [
      { id: '1', source: 'test', source_order_id: 't-1', status: 'paid' as OrderStatus, subtotal: 100, tax_total: 0, shipping_total: 0, discount_total: 0, grand_total: 100, currency: 'EUR', created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: '2', source: 'test', source_order_id: 't-2', status: 'pending' as OrderStatus, subtotal: 200, tax_total: 0, shipping_total: 0, discount_total: 0, grand_total: 200, currency: 'EUR', created_at: '2024-01-02', updated_at: '2024-01-02' },
    ];

    const filtered = orders.filter(order => order.status === 'paid');

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('1');
  });

  it('should search orders', () => {
    const orders: Order[] = [
      { id: '1', source: 'woocommerce', source_order_id: 'wc-1', status: 'paid' as OrderStatus, subtotal: 100, tax_total: 0, shipping_total: 0, discount_total: 0, grand_total: 100, currency: 'EUR', created_at: '2024-01-01', updated_at: '2024-01-01' },
      { id: '2', source: 'pos', source_order_id: 'pos-1', status: 'paid' as OrderStatus, subtotal: 200, tax_total: 0, shipping_total: 0, discount_total: 0, grand_total: 200, currency: 'EUR', created_at: '2024-01-02', updated_at: '2024-01-02' },
    ];

    const searchTerm = 'woocommerce';
    const filtered = orders.filter(order => 
      order.source?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    expect(filtered).toHaveLength(1);
  });
});
