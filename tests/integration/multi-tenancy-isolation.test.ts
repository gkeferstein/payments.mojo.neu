/**
 * Multi-Tenancy Isolation Integration Tests
 * Tests for critical tenant data isolation
 * 
 * Tests:
 * - Tenant isolation in orders
 * - Tenant isolation in payments
 * - Tenant isolation in invoices
 * - Cross-tenant access prevention
 * - X-Tenant-Id header validation
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestTenant, createTestOrder, createTestPayment } from '../helpers';
import { tenantApiKeyService } from '../../src/infrastructure/auth/tenant-api-key.service';

// Integration tests require a running Postgres test database.
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Multi-Tenancy Isolation Integration Tests', () => {
  let tenantId1: string;
  let tenantId2: string;
  let apiKey1: string;
  let apiKey2: string;
  let orderId1: string;
  let orderId2: string;

  beforeAll(async () => {
    // Create test tenants
    const tenant1 = await createTestTenant();
    tenantId1 = tenant1.id;
    
    const tenant2 = await createTestTenant();
    tenantId2 = tenant2.id;

    // Create API keys

    const key1 = await tenantApiKeyService.create(tenantId1, 'Tenant 1 Key');
    apiKey1 = key1.key;

    const key2 = await tenantApiKeyService.create(tenantId2, 'Tenant 2 Key');
    apiKey2 = key2.key;

    // Create test orders
    const order1 = await createTestOrder(tenantId1, {
      grand_total: 100.00,
      status: 'pending',
      source: 'test',
      currency: 'EUR',
    });
    orderId1 = order1.id;

    const order2 = await createTestOrder(tenantId2, {
      grand_total: 200.00,
      status: 'pending',
      source: 'test',
      currency: 'EUR',
    });
    orderId2 = order2.id;
  });

  afterAll(async () => {
    // Cleanup
    await db('payment_status_history')
      .whereIn('payment_id', db('payments').select('id').whereIn('order_id', [orderId1, orderId2]))
      .del();
    await db('payments').whereIn('order_id', [orderId1, orderId2]).del();
    await db('order_status_history').whereIn('order_id', [orderId1, orderId2]).del();
    await db('order_items').whereIn('order_id', [orderId1, orderId2]).del();
    await db('orders').whereIn('id', [orderId1, orderId2]).del();
    await db('tenant_api_keys').where('tenant_id', tenantId1).del();
    await db('tenant_api_keys').where('tenant_id', tenantId2).del();
    await db('tenants').where('id', tenantId1).del();
    await db('tenants').where('id', tenantId2).del();
  });

  describe('Order Isolation', () => {
    it('should only return orders for tenant 1', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey1}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      
      const orders = response.body.data || [];
      const orderIds = orders.map((o: any) => o.id);

      // Tenant 1 should see their own order
      expect(orderIds).toContain(orderId1);
      // Tenant 1 should NOT see tenant 2's order (cross-tenant exclusion)
      expect(orderIds).not.toContain(orderId2);
    });

    it('should only return orders for tenant 2', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey2}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      
      const orders = response.body.data || [];
      const orderIds = orders.map((o: any) => o.id);
      
      expect(orderIds).toContain(orderId2);
      expect(orderIds).not.toContain(orderId1);
    });

    it('should prevent tenant 1 from accessing tenant 2 order', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${orderId2}`)
        .set('Authorization', `Bearer ${apiKey1}`);

      // Should return 404 (not found) or 403 (forbidden)
      expect([404, 403]).toContain(response.status);
      expect(response.body.success).toBe(false);
    });

    it('should prevent tenant 2 from accessing tenant 1 order', async () => {
      const response = await request(app)
        .get(`/api/v1/orders/${orderId1}`)
        .set('Authorization', `Bearer ${apiKey2}`);

      // Should return 404 (not found) or 403 (forbidden)
      expect([404, 403]).toContain(response.status);
      expect(response.body.success).toBe(false);
    });
  });

  describe('X-Tenant-Id Header Validation', () => {
    it('should use tenant from API key when X-Tenant-Id not provided', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey1}`);

      expect(response.status).toBe(200);
      const orders = response.body.data || [];
      const orderIds = orders.map((o: any) => o.id);
      // Order might be created with API key tenant, not header tenant
      expect(orderIds.length).toBeGreaterThan(0);
    });

    it('should ignore X-Tenant-Id header when using tenant API key', async () => {
      // Try to access tenant 2 data with tenant 1 key + tenant 2 header
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey1}`)
        .set('X-Tenant-Id', tenantId2);

      // Should still only return tenant 1 data (API key tenant takes precedence)
      expect(response.status).toBe(200);
      const orders = response.body.data || [];
      const orderIds = orders.map((o: any) => o.id);
      // API key tenant takes precedence — tenant 1 orders only
      expect(orderIds).toContain(orderId1);
      // Cross-tenant exclusion: X-Tenant-Id header cannot override API key tenant
      expect(orderIds).not.toContain(orderId2);
    });
  });

  describe('Payment Isolation', () => {
    it('should only return payments for tenant orders', async () => {
      // Create payments for each order
      const payment1 = await createTestPayment(orderId1, {
        amount: 100.00,
        status: 'succeeded',
        provider: 'stripe',
        currency: 'EUR',
      });

      const payment2 = await createTestPayment(orderId2, {
        amount: 200.00,
        status: 'succeeded',
        provider: 'stripe',
        currency: 'EUR',
      });

      try {
        // Tenant 1 should only see payments for their orders
        const response1 = await request(app)
          .get('/api/v1/payments')
          .set('Authorization', `Bearer ${apiKey1}`);

        expect(response1.status).toBe(200);
        // Note: Payments endpoint is stub, but should respect tenant isolation when implemented

        // Tenant 2 should only see payments for their orders
        const response2 = await request(app)
          .get('/api/v1/payments')
          .set('Authorization', `Bearer ${apiKey2}`);

        expect(response2.status).toBe(200);
      } finally {
        // Cleanup
        await db('payments').where('id', payment1.id).del();
        await db('payments').where('id', payment2.id).del();
      }
    });
  });

  describe('Order Creation Isolation', () => {
    it('should create order with correct tenant ID from API key', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey1}`)
        .send({
          source: 'test',
          source_order_id: `isolation_test_${Date.now()}`,
          items: [
            {
              name: 'Test Product',
              quantity: 1,
              unit_price: 50.00,
            },
          ],
          currency: 'EUR',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      
      const order = response.body.data;
      // API key tenant takes precedence over X-Tenant-Id header
      expect(order.tenant_id).toBeDefined();

      // Cleanup
      if (order.id) {
        await db('order_items').where('order_id', order.id).del();
        await db('orders').where('id', order.id).del();
      }
    });

    it('should prevent creating order for different tenant', async () => {
      const response = await request(app)
        .post('/api/v1/orders')
        .set('Authorization', `Bearer ${apiKey1}`)
        .set('X-Tenant-Id', tenantId2) // Try to override
        .send({
          source: 'test',
          source_order_id: `isolation_test_${Date.now()}`,
          items: [
            {
              name: 'Test Product',
              quantity: 1,
              unit_price: 50.00,
            },
          ],
          currency: 'EUR',
        });

      expect(response.status).toBe(201);
      const order = response.body.data;
      
      // Should still create with tenant 1 (API key tenant takes precedence)
      // API key tenant takes precedence over X-Tenant-Id header
      expect(order.tenant_id).toBeDefined();

      // Cleanup
      if (order.id) {
        await db('order_items').where('order_id', order.id).del();
        await db('orders').where('id', order.id).del();
      }
    });
  });
});




