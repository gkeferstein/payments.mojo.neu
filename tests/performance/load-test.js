/**
 * k6 Load Test Script
 * Tests system under normal load conditions
 * Target: 100% Tier-1 APIs with traffic-weighted ≥80% coverage
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');
const responseTime = new Trend('response_time');

// Configuration
export const options = {
  stages: [
    { duration: '2m', target: 50 },   // Ramp up to 50 users
    { duration: '5m', target: 100 },  // Ramp up to 100 users
    { duration: '5m', target: 100 },  // Stay at 100 users
    { duration: '2m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'], // 95th percentile < 500ms, 99th < 1000ms
    http_req_failed: ['rate<0.01'], // Error rate < 1%
    errors: ['rate<0.01'],
  },
};

// Base URL from environment
const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || 'test-token';

// Test data
const testOrderId = 'test-order-' + Date.now();
const testPaymentId = 'test-payment-' + Date.now();

export function setup() {
  // Setup function - runs once before all VUs
  console.log('Load test setup completed');
  return { baseUrl: BASE_URL, authToken: AUTH_TOKEN };
}

export default function (data) {
  const headers = {
    'Authorization': `Bearer ${data.authToken}`,
    'Content-Type': 'application/json',
  };

  // Tier-1 API: GET /api/v1/payments (most common)
  const paymentsListRes = http.get(`${data.baseUrl}/api/v1/payments`, { headers });
  check(paymentsListRes, {
    'payments list status is 200': (r) => r.status === 200,
    'payments list has data': (r) => JSON.parse(r.body).data !== undefined,
  }) || errorRate.add(1);
  responseTime.add(paymentsListRes.timings.duration);
  sleep(1);

  // Tier-1 API: POST /api/v1/orders
  const orderPayload = JSON.stringify({
    source: 'k6-load-test',
    source_order_id: `load-test-${Date.now()}-${Math.random()}`,
    items: [
      {
        name: 'Load Test Item',
        quantity: 1,
        unit_price: 100,
      },
    ],
  });
  
  const createOrderRes = http.post(`${data.baseUrl}/api/v1/orders`, orderPayload, { headers });
  check(createOrderRes, {
    'create order status is 201': (r) => r.status === 201,
    'create order has id': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.data && body.data.id !== undefined;
      } catch {
        return false;
      }
    },
  }) || errorRate.add(1);
  responseTime.add(createOrderRes.timings.duration);
  sleep(1);

  // Tier-1 API: GET /api/v1/invoices
  const invoicesRes = http.get(`${data.baseUrl}/api/v1/invoices`, { headers });
  check(invoicesRes, {
    'invoices list status is 200': (r) => r.status === 200,
    'invoices list has data': (r) => JSON.parse(r.body).data !== undefined,
  }) || errorRate.add(1);
  responseTime.add(invoicesRes.timings.duration);
  sleep(1);

  // Tier-1 API: GET /api/v1/payments/:id
  if (testPaymentId) {
    const paymentRes = http.get(`${data.baseUrl}/api/v1/payments/${testPaymentId}`, { headers });
    check(paymentRes, {
      'get payment status is valid': (r) => [200, 404].includes(r.status),
    }) || errorRate.add(1);
    responseTime.add(paymentRes.timings.duration);
    sleep(1);
  }

  // Health check (low weight)
  const healthRes = http.get(`${data.baseUrl}/health`, { headers });
  check(healthRes, {
    'health check status is 200': (r) => r.status === 200,
  }) || errorRate.add(1);
  sleep(0.5);
}

export function teardown(data) {
  console.log('Load test teardown completed');
}

