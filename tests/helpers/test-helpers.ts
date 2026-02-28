/**
 * Test Helper Utilities
 * Common functions for testing
 */

import { db } from '../../src/infrastructure/database';

/**
 * Create test tenant
 */
export async function createTestTenant(tenantId: string = `test-tenant-${Date.now()}`) {
  await db('tenants').insert({
    id: tenantId,
    name: 'Test Tenant',
    slug: `test-tenant-${Date.now()}`,
    created_at: new Date(),
    updated_at: new Date(),
  });
  return tenantId;
}

/**
 * Clean up test tenant
 */
export async function cleanupTestTenant(tenantId: string) {
  await db('tenants').where({ id: tenantId }).del();
}

/**
 * Create test customer
 */
export async function createTestCustomer(tenantId: string, customerId?: string) {
  const id = customerId || `test-customer-${Date.now()}`;
  await db('customers').insert({
    id,
    tenant_id: tenantId,
    email: `test-${Date.now()}@example.com`,
    name: 'Test Customer',
    created_at: new Date(),
    updated_at: new Date(),
  });
  return id;
}

/**
 * Get test auth token (mock)
 */
export function getTestAuthToken(tenantId?: string, isPlatformAdmin: boolean = false): string {
  // In real tests, this would generate a valid JWT
  // For now, return a mock token
  return `test-token-${tenantId || 'default'}-${isPlatformAdmin ? 'admin' : 'user'}`;
}

/**
 * Create test order
 */
export async function createTestOrder(tenantId: string, orderData?: any) {
  const orderId = orderData?.id || `test-order-${Date.now()}`;
  await db('orders').insert({
    id: orderId,
    tenant_id: tenantId,
    source: orderData?.source || 'test',
    source_order_id: orderData?.source_order_id || `test-source-${Date.now()}`,
    status: orderData?.status || 'pending',
    currency: orderData?.currency || 'EUR',
    subtotal: orderData?.subtotal || 100,
    tax_total: orderData?.tax_total || 19,
    grand_total: orderData?.grand_total || 119,
    created_at: new Date(),
    updated_at: new Date(),
  });
  return orderId;
}

/**
 * Wait for async operations
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

