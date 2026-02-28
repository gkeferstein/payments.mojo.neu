/**
 * Test Setup
 * Konfiguriert Jest und stellt Mock-Funktionen bereit
 */

// Mock environment variables
process.env.NODE_ENV = 'test';
process.env.DB_HOST = 'localhost';
process.env.DB_PORT = '5432';
process.env.DB_NAME = 'payments_test';
process.env.DB_USER = 'test';
process.env.DB_PASSWORD = 'test';
process.env.ENCRYPTION_KEY = 'test-encryption-key-min-32-chars-long';
process.env.API_KEY_SECRET = 'test-api-key-secret';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.CLERK_SECRET_KEY = 'sk_test_clerk_secret';
process.env.STRIPE_SECRET_KEY = 'sk_test_stripe_secret';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';


// ✅ KRITISCH: Drop alte Trigger, falls sie existieren (von vorherigen Migrations)
// Diese Trigger würden sonst versuchen, payment_status_history ohne ID einzufügen
// Da PostgreSQL keine CUIDs generieren kann, müssen wir die History-Einträge
// explizit über Repositories erstellen, die createId() verwenden können
import { db } from '../src/infrastructure/database';

(async () => {
  try {
    await db.raw('DROP TRIGGER IF EXISTS log_payment_status_change_trigger ON payments').catch(() => {});
    await db.raw('DROP TRIGGER IF EXISTS log_order_status_change_trigger ON orders').catch(() => {});
    await db.raw('DROP TRIGGER IF EXISTS log_invoice_status_change_trigger ON invoices').catch(() => {});
    await db.raw('DROP FUNCTION IF EXISTS log_payment_status_change').catch(() => {});
    await db.raw('DROP FUNCTION IF EXISTS log_order_status_change').catch(() => {});
    await db.raw('DROP FUNCTION IF EXISTS log_invoice_status_change').catch(() => {});
  } catch (error: any) {
    // Ignore errors - triggers might not exist
    console.warn('Warning: Could not drop triggers in test setup:', error.message);
  }
})();


// Export test utilities
export const mockTenantId = 'tenant_test_123';
export const mockUserId = 'user_test_123';
export const mockOrderId = 'order_test_123';
export const mockPaymentId = 'payment_test_123';

/**
 * Create mock database transaction
 */
export function createMockTransaction() {
  const trx: any = jest.fn().mockImplementation((table: string) => ({
    where: jest.fn().mockReturnThis(),
    insert: jest.fn().mockReturnThis(),
    update: jest.fn().mockReturnThis(),
    delete: jest.fn().mockReturnThis(),
    returning: jest.fn().mockResolvedValue([]),
    first: jest.fn().mockResolvedValue(null),
  }));
  
  trx.commit = jest.fn().mockResolvedValue(undefined);
  trx.rollback = jest.fn().mockResolvedValue(undefined);
  
  return trx;
}

/**
 * Create mock logger
 */
export const mockLogger = {
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};

/**
 * Reset all mocks between tests
 */
export function resetMocks() {
  jest.clearAllMocks();
}
