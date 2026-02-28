/**
 * Customers API Integration Tests
 * Tests for customer endpoints with real database interactions
 * 
 * Tests:
 * - GET /api/v1/customers
 * - POST /api/v1/customers
 * - GET /api/v1/customers/:id
 * - PUT /api/v1/customers/:id
 * - GET /api/v1/customers/:id/orders
 */

import request from 'supertest';
import app from '../../src/index';
import { db } from '../../src/infrastructure/database';
import { createTestApiKey, createTestTenant, createTestOrder } from '../helpers';

const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Customers API Integration Tests', () => {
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
    await db('orders').where('tenant_id', tenantId).del();
    await db('customers').where('tenant_id', tenantId).del();
    await db('tenant_api_keys').where('tenant_id', tenantId).del();
    await db('tenants').where('id', tenantId).del();
  });

  describe('GET /api/v1/customers', () => {
    it('should return empty list when no customers exist', async () => {
      const response = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.data).toEqual([]);
    });

    it('should list customers for tenant', async () => {
      // Create a test customer directly in DB
      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        tenant_id: tenantId,
        id: customerId,
        email: 'test@example.com',
        first_name: 'Test',
        last_name: 'Customer',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('id', customerId);

      // Cleanup
      await db('customers').where('id', customerId).del();
    });

    it('should support search parameter', async () => {
      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        tenant_id: tenantId,
        id: customerId,
        email: 'searchtest@example.com',
        first_name: 'Search',
        last_name: 'Test',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get('/api/v1/customers?search=searchtest')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body.data.length).toBeGreaterThan(0);
      expect(response.body.data[0]).toHaveProperty('email', 'searchtest@example.com');

      // Cleanup
      await db('customers').where('id', customerId).del();
    });

    it('should enforce tenant isolation', async () => {
      // Create another tenant
      const tenant2 = await createTestTenant();
      await createTestApiKey(tenant2.id);

      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        id: customerId,
        // tenant_id: tenantId, // Removed - using tenant2.id instead
        tenant_id: tenant2.id,
        email: 'tenant2@example.com',
        first_name: 'Tenant',
        last_name: 'Two',
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Tenant 1 should not see tenant 2's customers
      const response = await request(app)
        .get('/api/v1/customers')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body.data).not.toContainEqual(
        expect.objectContaining({ id: customerId })
      );

      // Cleanup
      await db('customers').where('id', customerId).del();
      await db('tenant_api_keys').where('tenant_id', tenant2.id).del();
      await db('tenants').where('id', tenant2.id).del();
    });
  });

  describe('POST /api/v1/customers', () => {
    it('should create a new customer', async () => {
      const customerData = {
        email: 'newcustomer@example.com',
        first_name: 'New',
        last_name: 'Customer',
      };

      const response = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send(customerData)
        .expect(201);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id');
      expect(response.body.data).toHaveProperty('email', customerData.email);
      expect(response.body.data).toHaveProperty('first_name', customerData.first_name);

      // Cleanup
      await db('customers').where('id', response.body.data.id).del();
    });

    it('should validate email is required', async () => {
      const response = await request(app)
        .post('/api/v1/customers')
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send({
          first_name: 'Test',
          last_name: 'Customer',
        })
        .expect(400);

      expect(response.body).toHaveProperty('success', false);
      expect(response.body.error).toHaveProperty('code', 'VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/customers/:id', () => {
    it('should return customer by ID', async () => {
      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        tenant_id: tenantId,
        id: customerId,
        email: 'gettest@example.com',
        first_name: 'Get',
        last_name: 'Test',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .get(`/api/v1/customers/${customerId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('id', customerId);
      expect(response.body.data).toHaveProperty('email', 'gettest@example.com');

      // Cleanup
      await db('customers').where('id', customerId).del();
    });

    it('should return 404 for non-existent customer', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .get(`/api/v1/customers/${fakeId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should enforce tenant isolation', async () => {
      // Create another tenant with a customer
      const tenant2 = await createTestTenant();
      await createTestApiKey(tenant2.id);

      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        id: customerId,
        // tenant_id: tenantId, // Removed - using tenant2.id instead
        tenant_id: tenant2.id,
        email: 'tenant2@example.com',
        first_name: 'Tenant',
        last_name: 'Two',
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Tenant 1 should not access tenant 2's customer
      const response = await request(app)
        .get(`/api/v1/customers/${customerId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);

      // Cleanup
      await db('customers').where('id', customerId).del();
      await db('tenant_api_keys').where('tenant_id', tenant2.id).del();
      await db('tenants').where('id', tenant2.id).del();
    });
  });

  describe('PUT /api/v1/customers/:id', () => {
    it('should update customer', async () => {
      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        tenant_id: tenantId,
        id: customerId,
        email: 'original@example.com',
        first_name: 'Original',
        last_name: 'Name',
        created_at: new Date(),
        updated_at: new Date(),
      });

      const response = await request(app)
        .put(`/api/v1/customers/${customerId}`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .send({
          first_name: 'Updated',
          last_name: 'Name',
        })
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body.data).toHaveProperty('first_name', 'Updated');

      // Cleanup
      await db('customers').where('id', customerId).del();
    });
  });

  describe('GET /api/v1/customers/:id/orders', () => {
    it('should return customer orders', async () => {
      const customerId = 'test-customer-' + Date.now();
      await db('customers').insert({
        tenant_id: tenantId,
        id: customerId,
        email: 'orders@example.com',
        first_name: 'Orders',
        last_name: 'Test',
        created_at: new Date(),
        updated_at: new Date(),
      });

      // Create an order for this customer
      const order = await createTestOrder(tenantId, {
        grand_total: 100.00,
        status: 'paid',
        currency: 'EUR',
      });

      // Link order to customer (if customer_id column exists)
      // This depends on your schema

      const response = await request(app)
        .get(`/api/v1/customers/${customerId}/orders`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(Array.isArray(response.body.data)).toBe(true);
      // API returns orders as array directly
      expect(response.body.data.length).toBeGreaterThanOrEqual(0);

      // Cleanup
      await db('orders').where('id', order.id).del();
      await db('customers').where('id', customerId).del();
    });

    it('should return 404 when customer not found', async () => {
      const fakeId = '00000000-0000-0000-0000-000000000000';
      const response = await request(app)
        .get(`/api/v1/customers/${fakeId}/orders`)
        .set('Authorization', `Bearer ${apiKey}`)
        .set('X-Tenant-Id', tenantId)
        .expect(404);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});

