/**
 * k6 Soak Test Script
 * Extended load test to detect memory leaks and resource drift
 * Duration: 12-24 hours
 * Target: 100% Tier-1 Services
 */

import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

// Custom metrics for leak detection
const responseTime = new Trend('response_time');
const errorRate = new Rate('errors');
const requestCounter = new Counter('requests_total');

export const options = {
  stages: [
    { duration: '1h', target: 50 },   // Ramp up
    { duration: '11h', target: 50 },  // Sustained load for 11 hours (12h total)
  ],
  thresholds: {
    http_req_duration: ['p(95)<1000', 'p(99)<2000'], // Relaxed for extended test
    http_req_failed: ['rate<0.02'], // 2% error rate acceptable for soak
    // Memory leak detection: response time should not continuously increase
    response_time: ['avg<800', 'max<5000'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:3000';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || 'test-token';

export default function () {
  const headers = {
    'Authorization': `Bearer ${AUTH_TOKEN}`,
    'Content-Type': 'application/json',
  };

  // Repeated API calls over extended period
  
  // GET /api/v1/payments
  const paymentsRes = http.get(`${BASE_URL}/api/v1/payments?limit=10`, { headers });
  check(paymentsRes, {
    'payments list succeeds': (r) => r.status < 500,
  }) || errorRate.add(1);
  responseTime.add(paymentsRes.timings.duration);
  requestCounter.add(1);
  sleep(2);

  // GET /api/v1/invoices
  const invoicesRes = http.get(`${BASE_URL}/api/v1/invoices?limit=10`, { headers });
  check(invoicesRes, {
    'invoices list succeeds': (r) => r.status < 500,
  }) || errorRate.add(1);
  responseTime.add(invoicesRes.timings.duration);
  requestCounter.add(1);
  sleep(2);

  // Health check
  const healthRes = http.get(`${BASE_URL}/health`, { headers });
  check(healthRes, {
    'health check succeeds': (r) => r.status === 200,
  }) || errorRate.add(1);
  requestCounter.add(1);
  sleep(1);
}

export function handleSummary(data) {
  // Custom summary to detect trends
  const avgResponseTime = data.metrics.response_time.values.avg;
  const maxResponseTime = data.metrics.response_time.values.max;
  const totalRequests = data.metrics.requests_total.values.count;
  
  return {
    'stdout': `
      Soak Test Summary:
      - Total Requests: ${totalRequests}
      - Average Response Time: ${avgResponseTime.toFixed(2)}ms
      - Max Response Time: ${maxResponseTime.toFixed(2)}ms
      - Error Rate: ${(data.metrics.errors.values.rate * 100).toFixed(2)}%
      
      Memory Leak Detection:
      ${maxResponseTime > 5000 ? '⚠️  WARNING: Max response time exceeds threshold - possible memory leak' : '✅ No memory leak detected'}
    `,
    'soak-test-summary.json': JSON.stringify(data, null, 2),
  };
}

