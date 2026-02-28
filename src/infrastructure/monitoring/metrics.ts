/**
 * Metrics Collection
 * Simple metrics for monitoring (can be extended with Prometheus later)
 */

import { logger } from '../logging/logger';

interface Metric {
  name: string;
  value: number;
  labels?: Record<string, string>;
  timestamp: Date;
}

class MetricsCollector {
  private metrics: Metric[] = [];
  private readonly MAX_METRICS = 1000; // Keep last 1000 metrics in memory

  /**
   * Increment a counter metric
   */
  increment(name: string, labels?: Record<string, string>): void {
    this.record({
      name: `${name}_total`,
      value: 1,
      labels,
      timestamp: new Date(),
    });
  }

  /**
   * Record a gauge metric (current value)
   */
  gauge(name: string, value: number, labels?: Record<string, string>): void {
    this.record({
      name: `${name}_current`,
      value,
      labels,
      timestamp: new Date(),
    });
  }

  /**
   * Record a histogram metric (duration, size, etc.)
   */
  histogram(name: string, value: number, labels?: Record<string, string>): void {
    this.record({
      name: `${name}_duration_ms`,
      value,
      labels,
      timestamp: new Date(),
    });
  }

  /**
   * Record a metric
   */
  private record(metric: Metric): void {
    this.metrics.push(metric);

    // Keep only last MAX_METRICS
    if (this.metrics.length > this.MAX_METRICS) {
      this.metrics.shift();
    }

    // Log metric (in production, this would go to Prometheus/StatsD/etc.)
    if (process.env.LOG_METRICS === 'true') {
      logger.debug('Metric recorded', {
        metric: metric.name,
        value: metric.value,
        labels: metric.labels,
      });
    }
  }

  /**
   * Get metrics summary (for /metrics endpoint)
   */
  getSummary(): Record<string, any> {
    const summary: Record<string, any> = {};

    // Group metrics by name
    const grouped = this.metrics.reduce(
      (acc, metric) => {
        if (!acc[metric.name]) {
          acc[metric.name] = [];
        }
        acc[metric.name].push(metric.value);
        return acc;
      },
      {} as Record<string, number[]>
    );

    // Calculate statistics
    for (const [name, values] of Object.entries(grouped)) {
      const sorted = [...values].sort((a, b) => a - b);
      summary[name] = {
        count: values.length,
        sum: values.reduce((a, b) => a + b, 0),
        min: sorted[0],
        max: sorted[sorted.length - 1],
        avg: values.reduce((a, b) => a + b, 0) / values.length,
        p50: sorted[Math.floor(sorted.length * 0.5)],
        p95: sorted[Math.floor(sorted.length * 0.95)],
        p99: sorted[Math.floor(sorted.length * 0.99)],
      };
    }

    return summary;
  }

  /**
   * Clear all metrics
   */
  clear(): void {
    this.metrics = [];
  }
}

export const metrics = new MetricsCollector();

/**
 * Error Rate Monitoring
 * Tracks error rate to ensure it stays below 0.0001%
 */
interface ErrorRateMetrics {
  totalRequests: number;
  totalErrors: number;
  errorRate: number; // (totalErrors / totalRequests) * 100
  windowStart: Date;
  windowEnd: Date;
}

class ErrorRateMonitor {
  private readonly windowSize = 60000; // 1 minute window
  private requestTimestamps: number[] = [];
  private errorTimestamps: number[] = [];

  /**
   * Record a request
   */
  recordRequest(): void {
    const now = Date.now();
    this.requestTimestamps.push(now);
    this.cleanOldTimestamps();
  }

  /**
   * Record an error
   */
  recordError(): void {
    const now = Date.now();
    this.errorTimestamps.push(now);
    this.cleanOldTimestamps();
  }

  /**
   * Clean old timestamps outside the window
   */
  private cleanOldTimestamps(): void {
    const cutoff = Date.now() - this.windowSize;
    this.requestTimestamps = this.requestTimestamps.filter(t => t > cutoff);
    this.errorTimestamps = this.errorTimestamps.filter(t => t > cutoff);
  }

  /**
   * Calculate error rate metrics
   */
  calculateErrorRate(): ErrorRateMetrics {
    this.cleanOldTimestamps();
    
    const totalRequests = this.requestTimestamps.length;
    const totalErrors = this.errorTimestamps.length;
    
    // Error rate as percentage: (errors / requests) * 100
    const errorRate = totalRequests > 0 
      ? (totalErrors / totalRequests) * 100 
      : 0;

    return {
      totalRequests,
      totalErrors,
      errorRate,
      windowStart: new Date(Date.now() - this.windowSize),
      windowEnd: new Date(),
    };
  }

  /**
   * Check if error rate exceeds threshold (0.0001%)
   * @returns true if error rate is below threshold, false otherwise
   */
  async checkThreshold(): Promise<boolean> {
    const errorRateMetrics = this.calculateErrorRate();
    const threshold = 0.0001; // 0.0001%

    if (errorRateMetrics.errorRate > threshold) {
      logger.error('Error Rate Threshold Exceeded', {
        errorRate: errorRateMetrics.errorRate,
        threshold,
        totalRequests: errorRateMetrics.totalRequests,
        totalErrors: errorRateMetrics.totalErrors,
        windowStart: errorRateMetrics.windowStart.toISOString(),
        windowEnd: errorRateMetrics.windowEnd.toISOString(),
      });

      // Send to Sentry if available (async, don't await to avoid blocking)
      import('./sentry.service')
        .then(({ isSentryActive, captureMessage }) => {
          if (isSentryActive()) {
            captureMessage('Error Rate Threshold Exceeded', 'error', {
              errorRate: errorRateMetrics.errorRate,
              threshold,
              totalRequests: errorRateMetrics.totalRequests,
              totalErrors: errorRateMetrics.totalErrors,
            });
          }
        })
        .catch(() => {
          // Sentry not available - continue
        });

      // Increment alert metric (use global metrics instance)
      metrics.increment('error_rate_threshold_exceeded', {
        errorRate: errorRateMetrics.errorRate.toString(),
      });

      return false;
    }

    return true;
  }
}

export const errorRateMonitor = new ErrorRateMonitor();

import { Request, Response, NextFunction } from 'express';

/**
 * Request metrics middleware
 */
export function recordRequestMetrics(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  const method = req.method;
  const path = req.path;

  // Record request for error rate monitoring (skip health checks)
  if (!path.includes('/health') && !path.includes('/metrics')) {
    errorRateMonitor.recordRequest();
  }

  res.on('finish', () => {
    const duration = Date.now() - start;
    const statusCode = res.statusCode;

    // Record request duration
    metrics.histogram('http_request', duration, {
      method,
      path,
      status: statusCode.toString(),
    });

    // Increment request counter
    metrics.increment('http_requests', {
      method,
      path,
      status: statusCode.toString(),
    });

    // Record error if status >= 500
    if (statusCode >= 500) {
      metrics.increment('http_errors', {
        method,
        path,
        status: statusCode.toString(),
      });

      // Record error for error rate monitoring (skip health checks)
      if (!path.includes('/health') && !path.includes('/metrics')) {
        errorRateMonitor.recordError();
      }
    }
  });

  next();
}

/**
 * Get error rate metrics
 */
export function getErrorRateMetrics(): ErrorRateMetrics {
  return errorRateMonitor.calculateErrorRate();
}

/**
 * Check error rate threshold
 */
export async function checkErrorRateThreshold(): Promise<boolean> {
  return errorRateMonitor.checkThreshold();
}
