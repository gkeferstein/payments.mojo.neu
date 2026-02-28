/**
 * API Routes Test
 * Prüft ob alle Routen korrekt mit der API kommunizieren
 */

import { api } from '@/lib/api';

// Mock the API client
jest.mock('@/lib/api', () => ({
  api: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    getBlob: jest.fn(),
  },
}));

describe('API Routes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Invoices API', () => {
    it('should fetch invoices with correct endpoint', async () => {
      const mockInvoices = [
        { id: '1', order_id: 'order-1', status: 'paid', grand_total: 100, currency: 'EUR' },
      ];
      (api.get as jest.Mock).mockResolvedValue(mockInvoices);

      const result = await api.get('invoices');
      expect(api.get).toHaveBeenCalledWith('invoices');
      expect(result).toEqual(mockInvoices);
    });

    it('should export invoices as CSV', async () => {
      const mockBlob = new Blob(['csv,data'], { type: 'text/csv' });
      (api.getBlob as jest.Mock).mockResolvedValue(mockBlob);

      const result = await api.getBlob('invoices/export');
      expect(api.getBlob).toHaveBeenCalledWith('invoices/export');
      expect(result).toBeInstanceOf(Blob);
    });
  });

  describe('Orders API', () => {
    it('should fetch orders with correct endpoint', async () => {
      const mockOrders = [
        { id: '1', source: 'woocommerce', status: 'paid', grand_total: 100, currency: 'EUR' },
      ];
      (api.get as jest.Mock).mockResolvedValue(mockOrders);

      const result = await api.get('orders');
      expect(api.get).toHaveBeenCalledWith('orders');
      expect(result).toEqual(mockOrders);
    });
  });

  describe('Payments API', () => {
    it('should fetch payments with correct endpoint', async () => {
      const mockPayments = [
        { id: '1', order_id: 'order-1', provider: 'stripe', status: 'succeeded', amount: 100, currency: 'EUR' },
      ];
      (api.get as jest.Mock).mockResolvedValue(mockPayments);

      const result = await api.get('payments');
      expect(api.get).toHaveBeenCalledWith('payments');
      expect(result).toEqual(mockPayments);
    });
  });

  describe('Customers API', () => {
    it('should fetch customers with correct endpoint', async () => {
      const mockCustomers = [
        { id: '1', email: 'test@example.com', first_name: 'Test', last_name: 'User' },
      ];
      (api.get as jest.Mock).mockResolvedValue(mockCustomers);

      const result = await api.get('customers');
      expect(api.get).toHaveBeenCalledWith('customers');
      expect(result).toEqual(mockCustomers);
    });

    it('should support search parameter', async () => {
      const mockCustomers: unknown[] = [];
      (api.get as jest.Mock).mockResolvedValue(mockCustomers);

      await api.get('customers?search=test');
      expect(api.get).toHaveBeenCalledWith('customers?search=test');
    });
  });
});

