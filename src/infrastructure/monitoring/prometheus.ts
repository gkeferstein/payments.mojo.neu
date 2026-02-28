/**
 * Prometheus Metrics Integration
 * Exports metrics in Prometheus format for scraping
 */

import { Registry, Counter, Histogram, Gauge, collectDefaultMetrics } from 'prom-client';
import { logger } from '../logging/logger';

// Create a Registry for Prometheus metrics
export const register = new Registry();

// Collect default Node.js metrics (CPU, memory, etc.)
collectDefaultMetrics({ register });

// HTTP Request Metrics
export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
  buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
  registers: [register],
});

export const httpRequestTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

export const httpErrorsTotal = new Counter({
  name: 'http_errors_total',
  help: 'Total number of HTTP errors',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

// Database Metrics
export const dbQueryDuration = new Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries in seconds',
  labelNames: ['operation', 'table'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const dbQueryTotal = new Counter({
  name: 'db_queries_total',
  help: 'Total number of database queries',
  labelNames: ['operation', 'table', 'status'],
  registers: [register],
});

export const dbConnectionPool = new Gauge({
  name: 'db_connection_pool_size',
  help: 'Database connection pool size',
  labelNames: ['state'], // active, idle, waiting
  registers: [register],
});

// Business Metrics
export const paymentTotal = new Counter({
  name: 'payments_total',
  help: 'Total number of payments processed',
  labelNames: ['status', 'currency'],
  registers: [register],
});

export const paymentAmount = new Counter({
  name: 'payments_amount_total',
  help: 'Total amount of payments processed',
  labelNames: ['currency', 'status'],
  registers: [register],
});

export const orderTotal = new Counter({
  name: 'orders_total',
  help: 'Total number of orders',
  labelNames: ['status'],
  registers: [register],
});

// External Service Metrics
export const stripeApiCallDuration = new Histogram({
  name: 'stripe_api_call_duration_seconds',
  help: 'Duration of Stripe API calls in seconds',
  labelNames: ['operation', 'status'],
  buckets: [0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const stripeApiCallTotal = new Counter({
  name: 'stripe_api_calls_total',
  help: 'Total number of Stripe API calls',
  labelNames: ['operation', 'status'],
  registers: [register],
});

export const authMojoApiCallDuration = new Histogram({
  name: 'auth_mojo_api_call_duration_seconds',
  help: 'Duration of auth.mojo API calls in seconds',
  labelNames: ['operation', 'status'],
  buckets: [0.1, 0.5, 1, 2, 5],
  registers: [register],
});

export const authMojoApiCallTotal = new Counter({
  name: 'auth_mojo_api_calls_total',
  help: 'Total number of auth.mojo API calls',
  labelNames: ['operation', 'status'],
  registers: [register],
});

// Register all metrics
register.registerMetric(httpRequestDuration);
register.registerMetric(httpRequestTotal);
register.registerMetric(httpErrorsTotal);
register.registerMetric(dbQueryDuration);
register.registerMetric(dbQueryTotal);
register.registerMetric(dbConnectionPool);
register.registerMetric(paymentTotal);
register.registerMetric(paymentAmount);
register.registerMetric(orderTotal);
register.registerMetric(stripeApiCallDuration);
register.registerMetric(stripeApiCallTotal);
register.registerMetric(authMojoApiCallDuration);
register.registerMetric(authMojoApiCallTotal);

logger.info('Prometheus metrics initialized');

/**
 * Get metrics in Prometheus format
 */
export async function getMetrics(): Promise<string> {
  return register.metrics();
}

/**
 * Reset all metrics (useful for testing)
 */
export function resetMetrics(): void {
  register.resetMetrics();
  logger.debug('Prometheus metrics reset');
}

