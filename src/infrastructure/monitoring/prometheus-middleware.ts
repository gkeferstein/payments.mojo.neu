/**
 * Prometheus Middleware
 * Records HTTP metrics in Prometheus format
 */

import { Request, Response, NextFunction } from 'express';
import {
  httpRequestDuration,
  httpRequestTotal,
  httpErrorsTotal,
} from './prometheus';

/**
 * Middleware to record HTTP metrics for Prometheus
 * Should be used in addition to the existing metrics middleware
 */
export function recordPrometheusMetrics(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const start = Date.now();
  const method = req.method;
  const route = req.route?.path || req.path;

  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000; // Convert to seconds
    const status = res.statusCode.toString();

    // Record request duration
    httpRequestDuration.observe(
      {
        method,
        route,
        status,
      },
      duration
    );

    // Increment request counter
    httpRequestTotal.inc({
      method,
      route,
      status,
    });

    // Record error if status >= 500
    if (res.statusCode >= 500) {
      httpErrorsTotal.inc({
        method,
        route,
        status,
      });
    }
  });

  next();
}

