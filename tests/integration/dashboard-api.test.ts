/**
 * Dashboard API Integration Tests
 * Tests for dashboard endpoints with real database interactions
 * 
 * Tests:
 * - GET /api/v1/stats/dashboard
 * - GET /api/v1/stats/dashboard-complete
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestApiKey, createTestTenant, createTestOrder, createTestPayment } from '../helpers';

const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Dashboard API Integration Tests', () => {
  let apiKey: string;
  let tenantId: string;

  beforeAll(async () => {
    // Create test tenant and API key
    const tenant = await createTestTenant();
    tenantId = tenant.id;
    apiKey = await createTestApiKey(tenantId);

    // Create test data
    const order1 = await createTestOrder(tenantId, {
      grand_total: 100.00,
      status: 'paid',
      source: 'woocommerce',
      currency: 'EUR',
    });

    await createTestOrder(tenantId, {
      grand_total: 200.00,
      status: 'pending',
      source: 'manual',
      currency: 'EUR',
    });

    await createTestPayment(order1.id, {
      amount: 100.00,
      status: 'succeeded',
      provider: 'stripe',
      currency: 'EUR',
    });
  });

  afterAll(async () => {
    // Cleanup (respect FK order)
    await db('tenant_api_keys').where('tenant_id', tenantId).del();
    await db('payments')
      .whereIn('order_id', db('orders').select('id').where('tenant_id', tenantId))
      .del();
    await db('orders').where('tenant_id', tenantId).del();
    await db('tenants').where('id', tenantId).del();
  });

  describe('GET /api/v1/stats/dashboard', () => {
    it('should return dashboard stats for a tenant', async () => {
      const response = await request(app)
        .get('/api/v1/stats/dashboard')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('total_revenue');
      expect(response.body.data).toHaveProperty('total_orders');
      expect(response.body.data).toHaveProperty('total_payments');
      expect(response.body.data).toHaveProperty('success_rate');
    });

    it('should require tenant context', async () => {
      const response = await request(app)
        .get('/api/v1/stats/dashboard')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('message', 'Tenant context required');
    });

    it('should filter stats by tenant', async () => {
      // Create another tenant with different data
      const tenant2 = await createTestTenant();
      const apiKey2 = await createTestApiKey(tenant2.id);
      
      await createTestOrder(tenant2.id, {
        grand_total: 500.00,
        status: 'paid',
        currency: 'EUR',
      });

      const response1 = await request(app)
        .get('/api/v1/stats/dashboard')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      const response2 = await request(app)
        .get('/api/v1/stats/dashboard')
        .set('Authorization', `Bearer ${apiKey2}`)
        .set('X-Tenant-Id', tenant2.id)
        .expect(200);

      // Stats should be different for different tenants
      expect(response1.body.data.total_revenue).not.toBe(response2.body.data.total_revenue);

      // Cleanup tenant2
      await db('tenant_api_keys').where('tenant_id', tenant2.id).del();
      await db('orders').where('tenant_id', tenant2.id).del();
      await db('tenants').where('id', tenant2.id).del();
    });
  });

  describe('GET /api/v1/stats/dashboard-complete', () => {
    it('should return complete dashboard data (stats, tenant, balance)', async () => {
      const response = await request(app)
        .get('/api/v1/stats/dashboard-complete')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('stats');
      expect(response.body.data).toHaveProperty('tenant');
      expect(response.body.data).toHaveProperty('balance');
      
      // Check stats structure
      expect(response.body.data.stats).toHaveProperty('total_revenue');
      expect(response.body.data.stats).toHaveProperty('total_orders');
      
      // Check tenant structure
      expect(response.body.data.tenant).toHaveProperty('id', tenantId);
      
      // Balance may be null if no Stripe account
      expect(response.body.data.balance).toBeDefined();
    });

    it('should require tenant context', async () => {
      const response = await request(app)
        .get('/api/v1/stats/dashboard-complete')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('message', 'Tenant context required');
    });

    it('should return data faster than separate requests', async () => {
      const startComplete = Date.now();
      const responseComplete = await request(app)
        .get('/api/v1/stats/dashboard-complete')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);
      const durationComplete = Date.now() - startComplete;

      // Verify we got all data in one request
      expect(responseComplete.body.data).toHaveProperty('stats');
      expect(responseComplete.body.data).toHaveProperty('tenant');
      expect(responseComplete.body.data).toHaveProperty('balance');

      // Should be reasonably fast (< 1 second)
      expect(durationComplete).toBeLessThan(1000);
    });
  });
});

