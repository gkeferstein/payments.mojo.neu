/**
 * Swagger & Prometheus Endpoints Integration Tests
 * Tests for API documentation and metrics endpoints
 * 
 * Tests:
 * - GET /api-docs (Swagger UI)
 * - GET /api-docs.json (OpenAPI JSON)
 * - GET /metrics (JSON format)
 * - GET /metrics?format=prometheus (Prometheus format)
 */

import request from 'supertest';
import app from '../../src/index';
import { createTestApiKey, createTestTenant } from '../helpers';

const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Swagger & Prometheus Endpoints Integration Tests', () => {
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
    const { db } = await import('../../src/infrastructure/database');
    await db('tenant_api_keys').where('tenant_id', tenantId).del();
    await db('tenants').where('id', tenantId).del();
  });

  describe('GET /api-docs (Swagger UI)', () => {
    it('should serve Swagger UI in development', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';

      const response = await request(app)
        .get('/api-docs')
        .expect(200);

      // Swagger UI returns HTML
      expect(response.headers['content-type']).toMatch(/text\/html/);

      process.env.NODE_ENV = originalEnv;
    });

    it('should require authentication in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .get('/api-docs')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);

      process.env.NODE_ENV = originalEnv;
    });

    it('should allow authenticated access in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .get('/api-docs')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.headers['content-type']).toMatch(/text\/html/);

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('GET /api-docs.json (OpenAPI JSON)', () => {
    it('should return OpenAPI specification as JSON', async () => {
      const response = await request(app)
        .get('/api-docs.json')
        .expect(200);

      expect(response.headers['content-type']).toMatch(/application\/json/);
      expect(response.body).toHaveProperty('openapi');
      expect(response.body).toHaveProperty('info');
      expect(response.body.info).toHaveProperty('title');
      expect(response.body.info).toHaveProperty('version');
      expect(response.body).toHaveProperty('paths');
      expect(response.body).toHaveProperty('components');
    });

    it('should include security schemes', async () => {
      const response = await request(app)
        .get('/api-docs.json')
        .expect(200);

      expect(response.body.components).toHaveProperty('securitySchemes');
      expect(response.body.components.securitySchemes).toHaveProperty('bearerAuth');
      expect(response.body.components.securitySchemes).toHaveProperty('apiKeyAuth');
    });

    it('should include error schemas', async () => {
      const response = await request(app)
        .get('/api-docs.json')
        .expect(200);

      expect(response.body.components.schemas).toHaveProperty('Error');
      expect(response.body.components.schemas).toHaveProperty('Success');
    });
  });

  describe('GET /metrics (JSON format)', () => {
    it('should return metrics in JSON format', async () => {
      const response = await request(app)
        .get('/metrics')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');
      expect(response.body.data).toHaveProperty('http');
      expect(response.body.data).toHaveProperty('database');
      expect(response.body.data).toHaveProperty('system');
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/metrics')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });

    it('should include system metrics', async () => {
      const response = await request(app)
        .get('/metrics')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.body.data.system).toHaveProperty('uptime');
      expect(response.body.data.system).toHaveProperty('memory');
      expect(response.body.data.system).toHaveProperty('cpu');
    });
  });

  describe('GET /metrics?format=prometheus', () => {
    it('should return metrics in Prometheus format when enabled', async () => {
      const originalEnv = process.env.ENABLE_PROMETHEUS;
      process.env.ENABLE_PROMETHEUS = 'true';

      const response = await request(app)
        .get('/metrics?format=prometheus')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      expect(response.headers['content-type']).toMatch(/text\/plain/);
      // Prometheus format is plain text with specific format
      expect(response.text).toContain('# HELP');
      expect(response.text).toContain('# TYPE');

      process.env.ENABLE_PROMETHEUS = originalEnv;
    });

    it('should fallback to JSON if Prometheus not enabled', async () => {
      const originalEnv = process.env.ENABLE_PROMETHEUS;
      delete process.env.ENABLE_PROMETHEUS;

      const response = await request(app)
        .get('/metrics?format=prometheus')
        .set('Authorization', `Bearer ${apiKey}`)
        .expect(200);

      // Should fallback to JSON
      expect(response.body).toHaveProperty('success', true);
      expect(response.body).toHaveProperty('data');

      process.env.ENABLE_PROMETHEUS = originalEnv;
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .get('/metrics?format=prometheus')
        .expect(401);

      expect(response.body).toHaveProperty('success', false);
    });
  });
});

