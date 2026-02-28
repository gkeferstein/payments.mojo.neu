/**
 * Products API Integration Tests
 * Tests for product endpoints with real database interactions
 * 
 * Tests:
 * - GET /api/v1/products
 * - POST /api/v1/products
 * - GET /api/v1/products/:id
 * - PUT /api/v1/products/:id
 * - DELETE /api/v1/products/:id
 * - POST /api/v1/products/:id/activate
 * - GET /api/v1/products/:id/entitlements
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestApiKey, createTestTenant } from '../helpers';

const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Products API Integration Tests', () => {
  let apiKey: string;
  let tenantId: string;

  beforeAll(async () => {
    // Create test tenant and API key
    const tenant = await createTestTenant();
    tenantId = tenant.id;
    apiKey = await createTestApiKey(tenantId);
  });

  afterAll(async () => {
    // Cleanup
    await db('products').where('tenant_id', tenantId).del();
    await db('tenant_api_keys').where('tenant_id', tenantId).del();
    await db('tenants').where('id', tenantId).del();
  });

  describe('GET /api/v1/products', () => {
    it('should return empty list when no products exist', async () => {
      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(Array.isArray(response.body.data)).toBe(true);
      const tenantProducts = response.body.data.filter((p: any) => p.tenant_id === tenantId);
      expect(tenantProducts).toEqual([]);
    });

    it('should list products for tenant', async () => {
      // Create a test product directly in DB
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Test Product',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.length).toBeGreaterThanOrEqual(1);
      const product = response.body.data.find((p: any) => p.id === productId); expect(product).toBeDefined();
      expect(product).toHaveProperty('name', 'Test Product');

      // Cleanup
      await db('products').where('id', productId).del();
    });

    it('should filter products by status', async () => {
      const productId1 = 'test-product-1-' + Date.now();
      const productId2 = 'test-product-2-' + Date.now();

      await db('products').insert([
        {
          id: productId1,
          tenant_id: tenantId,
          name: 'Active Product',
          price: 100.00,
          currency: 'EUR',
          status: 'active',
          created_at: new Date(),
          updated_at: new Date(),
        },
        {
          id: productId2,
          tenant_id: tenantId,
          name: 'Draft Product',
          price: 200.00,
          currency: 'EUR',
          status: 'draft',
          created_at: new Date(),
          updated_at: new Date(),
        },
      ]);

      const response = await request(app)
        .get('/api/v1/products?status=active')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body.data.length).toBeGreaterThanOrEqual(1);
      const activeProduct = response.body.data.find((p: any) => p.status === 'active'); expect(activeProduct).toBeDefined();

      // Cleanup
      await db('products').whereIn('id', [productId1, productId2]).del();
    });

    it('should enforce tenant isolation', async () => {
      // Create another tenant
      const tenant2 = await createTestTenant();
      // Note: apiKey2 would be needed if we were to test cross-tenant access,
      // but the current test only verifies data isolation via the original apiKey
      await createTestApiKey(tenant2.id);

      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        tenant_id: tenant2.id,
        name: 'Tenant 2 Product',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Tenant 1 should not see tenant 2's products
      const response = await request(app)
        .get('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body.data).not.toContainEqual(
        expect.objectContaining({ id: productId })
      );

      // Cleanup
      await db('products').where('id', productId).del();
      await db('tenant_api_keys').where('tenant_id', tenant2.id).del();
      await db('tenants').where('id', tenant2.id).del();
    });
  });

  describe('POST /api/v1/products', () => {
    it('should create a new product', async () => {
      const productData = {
        name: 'New Product',
        description: 'Test description',
        price: 99.99,
        currency: 'EUR',
        status: 'active',
      };

      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send(productData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('name', productData.name);
      expect(response.body.data).toHaveProperty('price', productData.price);

      // Cleanup
      await db('products').where('id', response.body.data.id).del();
    });

    it('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('code', 'VALIDATION_ERROR');
    });

    it('should validate price is positive', async () => {
      const response = await request(app)
        .post('/api/v1/products')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send({
          name: 'Test Product',
          price: -10,
        })
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/products/:id', () => {
    it('should return product by ID', async () => {
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Test Product',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id', productId);
      expect(response.body.data).toHaveProperty('name', 'Test Product');

      // Cleanup
      await db('products').where('id', productId).del();
    });

    it('should return 404 for non-existent product', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .get(`/api/v1/products/${fakeId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should enforce tenant isolation', async () => {
      // Create another tenant with a product
      const tenant2 = await createTestTenant();
      // Note: apiKey2 would be needed if we were to test cross-tenant access,
      // but the current test only verifies data isolation via the original apiKey
      await createTestApiKey(tenant2.id);

      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        tenant_id: tenant2.id,
        name: 'Tenant 2 Product',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Tenant 1 should not access tenant 2's product
      const response = await request(app)
        .get(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(403);

      expect(response.body).toHaveProperty('success', false);

      // Cleanup
      await db('products').where('id', productId).del();
      await db('tenant_api_keys').where('tenant_id', tenant2.id).del();
      await db('tenants').where('id', tenant2.id).del();
    });
  });

  describe('PUT /api/v1/products/:id', () => {
    it('should update product', async () => {
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Original Name',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .put(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send({
          name: 'Updated Name',
          price: 150.00,
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('name', 'Updated Name');
      expect(response.body.data).toHaveProperty('price', 150.00);

      // Cleanup
      await db('products').where('id', productId).del();
    });
  });

  describe('DELETE /api/v1/products/:id', () => {
    it('should archive product', async () => {
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Product to Archive',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .delete(`/api/v1/products/${productId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);

      // Verify product is archived
      const product = await db('products').where('id', productId).first();
      expect(product).toHaveProperty('status', 'archived');

      // Cleanup
      await db('products').where('id', productId).del();
    });
  });

  describe('POST /api/v1/products/:id/activate', () => {
    it('should activate a draft product', async () => {
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Draft Product',
        price: 100.00,
        currency: 'EUR',
        status: 'draft',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .post(`/api/v1/products/${productId}/activate`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('status', 'active');

      // Cleanup
      await db('products').where('id', productId).del();
    });
  });

  describe('GET /api/v1/products/:id/entitlements', () => {
    it('should return product entitlements', async () => {
      const productId = 'test-product-' + Date.now();
      await db('products').insert({
        id: productId,
        name: 'Product with Entitlements',
        price: 100.00,
        currency: 'EUR',
        status: 'active',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get(`/api/v1/products/${productId}/entitlements`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(Array.isArray(response.body.data)).toBe(true);
      // Entitlements are returned as an array

      // Cleanup
      await db('products').where('id', productId).del();
    });
  });
});

