/**
 * Request Timeout Middleware
 * Automatically times out requests that exceed the configured duration
 */

import { Request, Response, NextFunction } from 'express';
import { logger } from '../../infrastructure/logging/logger';

/**
 * Request timeout middleware
 * Aborts requests that exceed the specified timeout
 *
 * @param timeoutMs Timeout in milliseconds (default: 30 seconds)
 */
export function requestTimeout(timeoutMs: number = 30000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Set timeout
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        logger.warn('Request timeout', {
          method: req.method,
          path: req.path,
          timeout: timeoutMs,
          ip: req.ip,
        });

        res.status(408).json({
          success: false,
          error: {
            code: 'REQUEST_TIMEOUT',
            message: 'Request timeout - The request took too long to process',
          },
        });
      }
    }, timeoutMs);

    // Clear timeout when response is finished
    const originalEnd = res.end;
    res.end = function (chunk?: any, encoding?: any) {
      clearTimeout(timeout);
      originalEnd.call(this, chunk, encoding);
      return this;
    };

    next();
  };
}
