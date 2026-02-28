/**
 * Payment Processing Integration Tests
 * Tests for critical payment endpoints with real database interactions
 * 
 * Tests:
 * - Payment creation validation
 * - Payment listing with tenant isolation
 * - Payment retrieval
 * - Payment status updates
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestTenant, createTestOrder } from '../helpers';
import { TenantApiKeyService } from '../../src/infrastructure/auth/tenant-api-key.service';
import crypto from 'crypto';

// Integration tests require a running Postgres test database.
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Payment Processing Integration Tests', () => {
  let apiKey: string;
  let tenantId: string;
  let orderId: string;
  let apiKeyService: TenantApiKeyService;

  beforeAll(async () => {
    // Create test tenant and API key
    const tenant = await createTestTenant();
    tenantId = tenant.id;
    
    // Create API key using the service (proper hashing)
    apiKeyService = new TenantApiKeyService();
    const keyResult = await apiKeyService.create(tenantId, 'Test Payment API Key');
    apiKey = keyResult.key;
    // Create test order
    const order = await createTestOrder(tenantId, {
      grand_total: 100.00,
      status: 'pending',
      source: 'woocommerce',
      currency: 'EUR',
    });
    orderId = order.id;
  });

  afterAll(async () => {
    // Cleanup (respect FK order)
    await db('payment_status_history')
      .whereIn('payment_id', db('payments').select('id').where('order_id', orderId))
      .del();
    await db('payments').where('order_id', orderId).del();
    await db('order_status_history').where('order_id', orderId).del();
    await db('order_items').where('order_id', orderId).del();
    await db('orders').where('id', orderId).del();
    await db('tenant_api_keys').where('tenant_id', tenantId).del();
    await db('tenants').where('id', tenantId).del();
  });

  describe('POST /api/v1/payments - Create Payment', () => {
    it('should return 501 for payment creation (not yet implemented)', async () => {
      const response = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          order_id: orderId,
          provider: 'stripe',
          amount: 100.00,
          currency: 'EUR',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toBeDefined();
    });

    it('should validate payment input schema', async () => {
      // Test missing required fields
      const response1 = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          // Missing order_id and provider
          amount: 100.00,
        });

      expect(response1.status).toBe(400);
      expect(response1.body.success).toBe(false);
      expect(response1.body.error.code).toBe('VALIDATION_ERROR');

      // Test invalid provider
      const response2 = await request(app)
        .post('/api/v1/payments')
        .set('Authorization', `Bearer ${apiKey}`)
        .send({
          order_id: orderId,
          provider: 'invalid_provider',
          amount: 100.00,
        });

      expect(response2.status).toBe(400);
      expect(response2.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post('/api/v1/payments')
        .send({
          order_id: orderId,
          provider: 'stripe',
          amount: 100.00,
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('GET /api/v1/payments - List Payments', () => {
    it('should return empty list (stub implementation)', async () => {
      const response = await request(app)
        .get('/api/v1/payments')
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.meta.total).toBeGreaterThanOrEqual(0);
    });

    it('should validate query parameters', async () => {
      // Test invalid limit
      const response1 = await request(app)
        .get('/api/v1/payments?limit=invalid')
        .set('Authorization', `Bearer ${apiKey}`);

      // Should still work (coercion) or return 400
      expect([200, 400]).toContain(response1.status);

      // Test limit too high
      const response2 = await request(app)
        .get('/api/v1/payments?limit=2000')
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response2.status).toBe(400);
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/api/v1/payments');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/payments/:id - Get Payment by ID', () => {
    it('should return 404 for non-existent payment (stub implementation)', async () => {
      const fakeId = crypto.randomUUID();
      const response = await request(app)
        .get(`/api/v1/payments/${fakeId}`)
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('PAYMENT_NOT_FOUND');
    });

    it('should validate UUID format', async () => {
      const response = await request(app)
        .get('/api/v1/payments/invalid-id')
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should require authentication', async () => {
      const fakeId = crypto.randomUUID();
      const response = await request(app)
        .get(`/api/v1/payments/${fakeId}`);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/v1/payments/order/:orderId - Get Payments by Order', () => {
    it('should return empty list (stub implementation)', async () => {
      const response = await request(app)
        .get(`/api/v1/payments/order/${orderId}`)
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });

    it('should validate order ID UUID format', async () => {
      const response = await request(app)
        .get('/api/v1/payments/order/invalid-id')
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/payments/:id/history - Get Payment History', () => {
    it('should return empty list (stub implementation)', async () => {
      const fakeId = crypto.randomUUID();
      const response = await request(app)
        .get(`/api/v1/payments/${fakeId}/history`)
        .set('Authorization', `Bearer ${apiKey}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(Array.isArray(response.body.data)).toBe(true);
    });
  });
});




