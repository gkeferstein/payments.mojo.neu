/**
 * k6 Spike Test Script
 * Tests system resilience to sudden traffic spikes
 * Target: 100% Tier-1 APIs
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '1m', target: 100 },   // Normal load
    { duration: '10s', target: 1000 }, // Spike to 1000 users
    { duration: '1m', target: 1000 },  // Stay at spike
    { duration: '10s', target: 100 },  // Back to normal
    { duration: '1m', target: 100 },   // Normal load
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'], // Allow 5% error rate during spike
    errors: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || 'test-token';

export default function () {
  const headers = {
    'Authorization': `Bearer ${AUTH_TOKEN}`,
    'Content-Type': 'application/json',
  };

  // Rapid-fire requests to Tier-1 APIs
  
  // GET /api/v1/payments
  const paymentsRes = http.get(`${BASE_URL}/api/v1/payments`, { headers });
  check(paymentsRes, {
    'payments list succeeds': (r) => r.status < 500, // Accept 4xx, reject 5xx
  }) || errorRate.add(1);
  
  // GET /api/v1/invoices
  const invoicesRes = http.get(`${BASE_URL}/api/v1/invoices`, { headers });
  check(invoicesRes, {
    'invoices list succeeds': (r) => r.status < 500,
  }) || errorRate.add(1);
  
  // GET /health
  const healthRes = http.get(`${BASE_URL}/health`, { headers });
  check(healthRes, {
    'health check succeeds': (r) => r.status === 200,
  }) || errorRate.add(1);
  
  sleep(0.1); // Minimal sleep for maximum load
}

