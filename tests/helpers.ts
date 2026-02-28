/**
 * Test Helper Functions
 * Utility functions for creating test data
 */

import { db } from '../src/infrastructure/database';

// Simple UUID generator for testing
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface TestOrderData {
  grand_total?: number;
  status?: string;
  source?: string;
  metadata?: string;
  created_at?: Date;
  currency?: string;
}

export interface TestPaymentData {
  amount?: number;
  status?: string;
  provider?: string;
  created_at?: Date;
  currency?: string;
}

/**
 * Create a test tenant
 */
export async function createTestTenant() {
  const tenantId = generateUUID();
  const tenantName = `Test Tenant ${Date.now()}`;
  const slug = `test-tenant-${Date.now()}`;
  await db('tenants').insert({
    id: tenantId,
    name: tenantName,
    slug: slug,
    status: 'active',
    created_at: new Date(),
    updated_at: new Date(),
  });
  return { id: tenantId, name: tenantName };
};

/**
 * Create a test API key for a tenant
 */
export async function createTestApiKey(tenantId: string) {
  const { tenantApiKeyService } = await import('../src/infrastructure/auth/tenant-api-key.service');
  const result = await tenantApiKeyService.create(tenantId, 'Test API Key');
  return result.key;
}

/**
 * Create a test order
 */
export async function createTestOrder(
  tenantId: string,
  data: TestOrderData = {}
) {
  const orderId = generateUUID();
  const order = {
    id: orderId,
    tenant_id: tenantId,
    source: data.source || 'woocommerce',
    source_order_id: `test_order_${Date.now()}`,
    status: data.status || 'pending',
    currency: data.currency || 'EUR',
    subtotal: data.grand_total || 0,
    tax_total: 0,
    shipping_total: 0,
    discount_total: 0,
    grand_total: data.grand_total || 0,
    metadata: data.metadata || '{}',
    created_at: data.created_at || new Date(),
    updated_at: new Date(),
  };

  await db('orders').insert(order);
  return { ...order, id: orderId };
}

/**
 * Create a test payment
 */
/**
 * Create a test payment
 */
export async function createTestPayment(
  orderId: string,
  data: TestPaymentData = {}
) {
  // Get tenant_id from order
  const order = await db('orders').where('id', orderId).first();
  if (!order) {
    throw new Error(`Order ${orderId} not found`);
  }
  if (!order.tenant_id) {
    throw new Error(`Order ${orderId} has no tenant_id`);
  }

  const paymentId = generateUUID();
  const payment = {
    id: paymentId,
    tenant_id: order.tenant_id,
    order_id: orderId,
    provider: data.provider || 'stripe',
    status: data.status || 'succeeded',
    amount: data.amount || 0,
    currency: data.currency || 'EUR',
    refunded_amount: 0,
    created_at: data.created_at || new Date(),
    updated_at: new Date(),
  };

  await db('payments').insert(payment);
  return { ...payment, id: paymentId };
}

/**
 * Clean up test data
 */
export async function cleanupTestData(tenantId: string) {
  // Delete in correct order (respecting foreign keys)
  await db('payments')
    .whereIn('order_id', db('orders').select('id').where('tenant_id', tenantId))
    .del();
  await db('orders').where('tenant_id', tenantId).del();
  await db('tenant_api_keys').where('tenant_id', tenantId).del();
  await db('tenants').where('id', tenantId).del();
}

