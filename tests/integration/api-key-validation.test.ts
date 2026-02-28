/**
 * API Key Validation Integration Tests
 * Tests for critical API key authentication with real database
 * 
 * Tests:
 * - API key creation and validation
 * - API key authentication
 * - Invalid API key rejection
 * - Expired API key handling
 * - Tenant isolation via API keys
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestTenant } from '../helpers';
import { ApiKeyService } from '../../src/infrastructure/auth/api-key.service';
import { tenantApiKeyService } from '../../src/infrastructure/auth/tenant-api-key.service';
import crypto from 'crypto';

// Integration tests require a running Postgres test database.
const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('API Key Validation Integration Tests', () => {
  let tenantId1: string;
  let tenantId2: string;
  let apiKeyService: ApiKeyService;

  beforeAll(async () => {
    // Create test tenants
    const tenant1 = await createTestTenant();
    tenantId1 = tenant1.id;
    const tenant2 = await createTestTenant();
    tenantId2 = tenant2.id;

    apiKeyService = new ApiKeyService();
  });

  afterAll(async () => {
    // Cleanup
    await db('tenant_api_keys').where('tenant_id', tenantId1).del();
    await db('tenant_api_keys').where('tenant_id', tenantId2).del();
    await db('tenants').where('id', tenantId1).del();
    await db('tenants').where('id', tenantId2).del();
  });

  describe('API Key Creation and Validation', () => {
    it('should create and validate API key', async () => {
      // Create API key
      const keyResult = await apiKeyService.create({
        name: 'Test API Key',
      });

      expect(keyResult.apiKey).toBeDefined();
      expect(keyResult.record.key_prefix).toBeDefined();

      // Validate the API key
      const validationResult = await apiKeyService.validate(keyResult.apiKey);
      expect(validationResult).toBeDefined();
      expect(validationResult?.id).toBe(keyResult.record.id);
      // tenant_id not in api_keys table - managed via tenant_api_keys
      expect(validationResult?.is_active).toBe(true);
    });

    it('should reject invalid API key', async () => {
      const invalidKey = 'ph_live_invalid_key_' + crypto.randomBytes(32).toString('hex');
      const validationResult = await apiKeyService.validate(invalidKey);
      expect(validationResult).toBeNull();
    });

    it('should reject empty API key', async () => {
      const validationResult = await apiKeyService.validate('');
      expect(validationResult).toBeNull();
    });

    it('should reject API key with wrong prefix', async () => {
      const wrongPrefixKey = 'wrong_prefix_' + crypto.randomBytes(32).toString('hex');
      const validationResult = await apiKeyService.validate(wrongPrefixKey);
      expect(validationResult).toBeNull();
    });
  });

  describe('API Key Authentication via HTTP', () => {
    it('should authenticate request with valid API key', async () => {
      // Create API key
      const keyResult = await apiKeyService.create({
        name: 'Test Auth API Key',
      });

      // Make authenticated request
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${keyResult.apiKey}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should reject request without Authorization header', async () => {
      const response = await request(app)
        .get('/api/v1/orders');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject request with invalid API key', async () => {
      const invalidKey = 'ph_live_invalid_' + crypto.randomBytes(32).toString('hex');
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${invalidKey}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject request with malformed Authorization header', async () => {
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', 'InvalidFormat');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should reject deactivated API key', async () => {
      // Create and deactivate API key
      const keyResult = await apiKeyService.create({
        name: 'Test Deactivated Key',
      });

      await apiKeyService.deactivate(keyResult.record.id);

      // Try to use deactivated key
      const response = await request(app)
        .get('/api/v1/orders')
        .set('Authorization', `Bearer ${keyResult.apiKey}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Tenant Isolation via API Keys', () => {
    it('should isolate data by tenant', async () => {
      // Create tenant API keys for different tenants
      const key1Result = await tenantApiKeyService.create(tenantId1, 'Tenant 1 Key');
      const key2Result = await tenantApiKeyService.create(tenantId2, 'Tenant 2 Key');

      // Create orders for each tenant
      const order1 = await db('orders').insert({
        tenant_id: tenantId1,
        id: crypto.randomUUID(),
        source: 'test',
        source_order_id: 'order_1',
        status: 'pending',
        currency: 'EUR',
        grand_total: 100,
        created_at: new Date(),
        updated_at: new Date(),
      }).returning('*');

      const order2 = await db('orders').insert({
        tenant_id: tenantId2,
        id: crypto.randomUUID(),
        source: 'test',
        source_order_id: 'order_2',
        status: 'pending',
        currency: 'EUR',
        grand_total: 200,
        created_at: new Date(),
        updated_at: new Date(),
      }).returning('*');

      try {
        // Tenant 1 should only see their orders
        const response1 = await request(app)
          .get('/api/v1/orders')
          .set('Authorization', `Bearer ${key1Result.key}`);

        expect(response1.status).toBe(200);
        const orders1 = response1.body.data || [];
        const orderIds1 = orders1.map((o: any) => o.id);
        expect(orderIds1).toContain(order1[0].id);
        expect(orderIds1).not.toContain(order2[0].id);

        // Tenant 2 should only see their orders
        const response2 = await request(app)
          .get('/api/v1/orders')
          .set('Authorization', `Bearer ${key2Result.key}`);

        expect(response2.status).toBe(200);
        const orders2 = response2.body.data || [];
        const orderIds2 = orders2.map((o: any) => o.id);
        expect(orderIds2).toContain(order2[0].id);
        expect(orderIds2).not.toContain(order1[0].id);
      } finally {
        // Cleanup
        await db('orders').where('id', order1[0].id).del();
        await db('orders').where('id', order2[0].id).del();
        // Cleanup tenant API keys
        await db('tenant_api_keys').where('id', key1Result.record.id).del();
        await db('tenant_api_keys').where('id', key2Result.record.id).del();
      }
    });
  });

  describe('Platform Admin vs Tenant Admin', () => {
    it('should allow platform admin to access all data', async () => {
      // Create platform admin key
      const platformKey = await apiKeyService.create({
        name: 'Platform Admin Key',
      });

      // Create orders for different tenants
      const order1 = await db('orders').insert({
        tenant_id: tenantId1,
        id: crypto.randomUUID(),
        source: 'test',
        source_order_id: 'platform_test_1',
        status: 'pending',
        currency: 'EUR',
        grand_total: 100,
        created_at: new Date(),
        updated_at: new Date(),
      }).returning('*');

      const order2 = await db('orders').insert({
        tenant_id: tenantId2,
        id: crypto.randomUUID(),
        source: 'test',
        source_order_id: 'platform_test_2',
        status: 'pending',
        currency: 'EUR',
        grand_total: 200,
        created_at: new Date(),
        updated_at: new Date(),
      }).returning('*');

      try {
        // Platform admin should see all orders (tenantId is null, so no filter)
        const response = await request(app)
          .get('/api/v1/orders')
          .set('Authorization', `Bearer ${platformKey.apiKey}`);

        expect(response.status).toBe(200);
        const orders = response.body.data || [];
        const orderIds = orders.map((o: any) => o.id);
        expect(orderIds).toContain(order1[0].id);
        expect(orderIds).toContain(order2[0].id);
      } finally {
        // Cleanup
        await db('orders').where('id', order1[0].id).del();
        await db('orders').where('id', order2[0].id).del();
      }
    });
  });
});
