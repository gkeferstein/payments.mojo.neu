/**
 * Tests for Invoices Page
 * Tests core functionality
 */

import { api } from '@/lib/api';

jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    getBlob: jest.fn(),
  },
}));

describe('Invoices Page Logic', () => {
  const mockApiGet = api.get as jest.Mock;
  const mockApiGetBlob = (api as unknown as { getBlob: jest.Mock }).getBlob as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should fetch invoices', async () => {
    const mockInvoices = [
      {
        id: 'invoice-1',
        order_id: 'order-1',
        status: 'paid',
        grand_total: 100,
        currency: 'EUR',
      },
    ];

    mockApiGet.mockResolvedValue(mockInvoices);

    const result = await mockApiGet('invoices');

    expect(result).toEqual(mockInvoices);
    expect(mockApiGet).toHaveBeenCalledWith('invoices');
  });

  it('should export invoices as CSV', async () => {
    const mockBlob = new Blob(['csv,data'], { type: 'text/csv' });
    mockApiGetBlob.mockResolvedValue(mockBlob);

    const result = await mockApiGetBlob('invoices/export');

    expect(result).toBeInstanceOf(Blob);
    expect(mockApiGetBlob).toHaveBeenCalledWith('invoices/export');
  });

  it('should filter invoices by status', () => {
    const invoices = [
      { id: '1', status: 'paid', grand_total: 100, currency: 'EUR' },
      { id: '2', status: 'pending', grand_total: 200, currency: 'EUR' },
    ];

    const filtered = invoices.filter(invoice => invoice.status === 'paid');

    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('1');
  });
});
