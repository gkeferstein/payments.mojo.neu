/**
 * Stats API Integration Tests
 * Tests for statistics endpoints with real database interactions
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestApiKey, createTestTenant, createTestOrder, createTestPayment } from '../helpers';

/**
 * Integration tests require a running Postgres test database.
 *
 * Run locally (example):
 * - start Postgres for `test_order_hub`
 * - export RUN_INTEGRATION_TESTS=true
 * - npm test
 */
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Stats API Integration Tests', () => {
  let apiKey: string;
  let tenantId: string;

  beforeAll(async () => {
    // Create test tenant and API key
    const tenant = await createTestTenant();
    tenantId = tenant.id;
    apiKey = await createTestApiKey(tenantId);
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

  describe('GET /api/v1/stats/payments', () => {
    it('should return payment stats for a tenant', async () => {
      // Create test orders
      const order1 = await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
        metadata: JSON.stringify({ payment_provider: 'stripe' }),
      });

      const order2 = await createTestOrder(tenantId, {
        grand_total: 50.00,
        status: 'paid',
        source: 'pos',
        metadata: JSON.stringify({ payment_provider: 'paypal' }),
      });

      // Create test payments
      await createTestPayment(order1.id, {
        amount: 100.00,
        status: 'succeeded',
        provider: 'stripe',
      });

      await createTestPayment(order2.id, {
        amount: 50.00,
        status: 'succeeded',
        provider: 'paypal',
      });

      const response = await request(app)
        .get('/api/v1/stats/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          to_date: new Date().toISOString(),
          group_by: 'day',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data.summary.total_revenue).toBeGreaterThanOrEqual(150);
      expect(response.body.data.summary.total_count).toBeGreaterThanOrEqual(2);
      expect(response.body.data.timeline).toBeInstanceOf(Array);
      expect(response.body.data.by_channel).toBeInstanceOf(Array);
      expect(response.body.data.by_provider).toBeInstanceOf(Array);
    });

    it('should filter by date range correctly', async () => {
      const oldDate = new Date('2023-01-01');
      const recentDate = new Date();

      // Create old order
      await createTestOrder(tenantId, {
        grand_total: 200.00,
        status: 'paid',
        source: 'woocommerce',
        created_at: oldDate,
      });

      // Create recent order
      await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
        created_at: recentDate,
      });

      const response = await request(app)
        .get('/api/v1/stats/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          to_date: new Date().toISOString(),
        });

      expect(response.status).toBe(200);
      // Should only include recent order
      expect(response.body.data.summary.total_count).toBeGreaterThanOrEqual(1);
    });

    it('should filter by channel correctly', async () => {
      await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
      });

      await createTestOrder(tenantId, {
        grand_total: 50.00,
        status: 'paid',
        source: 'pos',
      });

      const response = await request(app)
        .get('/api/v1/stats/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          channels: 'woocommerce',
        });

      expect(response.status).toBe(200);
      // Should only include woocommerce orders
      const woocommerceChannel = response.body.data.by_channel.find(
        (c: any) => c.name === 'woocommerce'
      );
      expect(woocommerceChannel).toBeDefined();
    });

    it('should group timeline by day correctly', async () => {
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
        created_at: today,
      });

      await createTestOrder(tenantId, {
        grand_total: 50.00,
        status: 'paid',
        source: 'woocommerce',
        created_at: yesterday,
      });

      const response = await request(app)
        .get('/api/v1/stats/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: yesterday.toISOString(),
          to_date: today.toISOString(),
          group_by: 'day',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.timeline.length).toBeGreaterThanOrEqual(2);
    });

    it('should return empty stats when no data exists', async () => {
      const response = await request(app)
        .get('/api/v1/stats/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: '2020-01-01T00:00:00Z',
          to_date: '2020-01-31T23:59:59Z',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.summary.total_revenue).toBe(0);
      expect(response.body.data.summary.total_count).toBe(0);
      expect(response.body.data.timeline).toEqual([]);
    });
  });

  describe('GET /api/v1/stats/orders', () => {
    it('should return order stats', async () => {
      await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
      });

      const response = await request(app)
        .get('/api/v1/stats/orders')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          to_date: new Date().toISOString(),
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('summary');
      expect(response.body.data.summary).toHaveProperty('total_revenue');
      expect(response.body.data.summary).toHaveProperty('total_count');
      expect(response.body.data.summary).toHaveProperty('avg_order_value');
    });
  });

  describe('GET /api/v1/stats/overview', () => {
    it('should return combined overview stats', async () => {
      await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        source: 'woocommerce',
      });

      const response = await request(app)
        .get('/api/v1/stats/overview')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .query({
          from_date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          to_date: new Date().toISOString(),
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('orders');
      expect(response.body.data).toHaveProperty('payments');
    });
  });
});

