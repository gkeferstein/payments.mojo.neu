/**
 * Smoke Tests für payments.mojo v0.3.0
 * Basis-Tests für kritische Endpoints
 */

import request from 'supertest';
import app from '../src/index';

describe('payments.mojo Smoke Tests', () => {
  describe('Health Checks', () => {
    it('should return 200 or 503 for root health check', async () => {
      const response = await request(app).get('/health');
      // 503 is acceptable if database is not available in test environment
      expect([200, 503]).toContain(response.status);
      if (response.status === 200) {
        expect(response.body.status).toBe('ok');
      }
    });

    it('should return 200 for API v1 health check', async () => {
      const response = await request(app).get('/api/v1/health');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
      expect(response.body.version).toBe('v1');
    });
  });

  describe('API Endpoints (without auth)', () => {
    it('should return 401 for protected endpoints without API key', async () => {
      const response = await request(app).get('/api/v1/orders');
      expect([401, 403]).toContain(response.status);
    });

    it('should return 200 for webhook health check', async () => {
      const response = await request(app).get('/api/v1/webhooks');
      expect(response.status).toBe(200);
      expect(response.body.status).toBe('ok');
    });
  });

  describe('Unimplemented Features', () => {
    it('should return 404 for unregistered BTCPay webhook', async () => {
      const response = await request(app).post('/api/v1/webhooks/btcpay');
      expect(response.status).toBe(404);
    });
  });
});



