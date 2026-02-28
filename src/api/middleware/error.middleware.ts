/**
 * Global Error Handler Middleware
 * 
 * Centralizes error handling for all API routes.
 * Converts known error types to proper API responses.
 * Logs errors appropriately.
 */

import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { logger } from '../../infrastructure/logging/logger';
import { AppError } from '../../infrastructure/errors';

/**
 * Standard API error response format
 */
interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
  };
  requestId?: string;
}

/**
 * Create standardized error response
 */
function createErrorResponse(
  code: string,
  message: string,
  details?: any,
  requestId?: string
): ApiErrorResponse {
  const response: ApiErrorResponse = {
    success: false,
    error: {
      code,
      message,
    },
  };

  if (details) {
    response.error.details = details;
  }

  if (requestId) {
    response.requestId = requestId;
  }

  return response;
}

/**
 * Global error handler middleware
 * Must be registered AFTER all routes
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.headers['x-request-id'] as string | undefined;
  const isDevelopment = process.env.NODE_ENV !== 'production';

  // Already sent response - can't send another
  if (res.headersSent) {
    logger.error('Error after headers sent', {
      error: err.message,
      path: req.path,
      method: req.method,
    });
    return;
  }

  // Handle AppError and its subclasses
  if (err instanceof AppError) {
    // Log based on error type
    if (err.statusCode >= 500) {
      logger.error('Application error', {
        code: err.code,
        message: err.message,
        statusCode: err.statusCode,
        path: req.path,
        method: req.method,
        stack: err.stack,
        details: err.details,
        requestId,
      });
    } else {
      logger.warn('Client error', {
        code: err.code,
        message: err.message,
        statusCode: err.statusCode,
        path: req.path,
        method: req.method,
        requestId,
      });
    }

    res.status(err.statusCode).json(
      createErrorResponse(
        err.code,
        err.userMessage,
        isDevelopment ? err.details : undefined,
        requestId
      )
    );
    return;
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    const details = err.errors.map((e) => ({
      path: e.path.join('.'),
      message: e.message,
    }));

    logger.warn('Validation error', {
      path: req.path,
      method: req.method,
      errors: details,
      requestId,
    });

    res.status(400).json(
      createErrorResponse(
        'VALIDATION_ERROR',
        'Validation failed',
        details,
        requestId
      )
    );
    return;
  }

  // Handle database unique constraint violations
  if ((err as any).code === '23505') {
    logger.warn('Database constraint violation', {
      path: req.path,
      method: req.method,
      error: err.message,
      requestId,
    });

    res.status(409).json(
      createErrorResponse(
        'DUPLICATE_ENTRY',
        'A record with this identifier already exists',
        undefined,
        requestId
      )
    );
    return;
  }

  // Handle database foreign key violations
  if ((err as any).code === '23503') {
    logger.warn('Database foreign key violation', {
      path: req.path,
      method: req.method,
      error: err.message,
      requestId,
    });

    res.status(400).json(
      createErrorResponse(
        'INVALID_REFERENCE',
        'Referenced entity does not exist',
        undefined,
        requestId
      )
    );
    return;
  }

  // Handle Stripe errors
  if (err.name === 'StripeError' || (err as any).type?.startsWith('Stripe')) {
    const stripeError = err as any;
    logger.error('Stripe error', {
      type: stripeError.type,
      code: stripeError.code,
      message: err.message,
      path: req.path,
      method: req.method,
      requestId,
    });

    res.status(stripeError.statusCode || 500).json(
      createErrorResponse(
        `STRIPE_${stripeError.code?.toUpperCase() || 'ERROR'}`,
        isDevelopment ? err.message : 'Payment processing error',
        undefined,
        requestId
      )
    );
    return;
  }

  // Handle timeout errors
  if (err.name === 'TimeoutError' || err.message?.includes('timeout')) {
    logger.error('Request timeout', {
      path: req.path,
      method: req.method,
      error: err.message,
      requestId,
    });

    res.status(504).json(
      createErrorResponse(
        'TIMEOUT',
        'The request timed out',
        undefined,
        requestId
      )
    );
    return;
  }

  // Handle unknown errors - don't leak internal details in production
  logger.error('Unhandled error', {
    name: err.name,
    message: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method,
    requestId,
  });

  res.status(500).json(
    createErrorResponse(
      'INTERNAL_ERROR',
      isDevelopment ? err.message : 'An unexpected error occurred',
      isDevelopment ? { stack: err.stack } : undefined,
      requestId
    )
  );
}

/**
 * Async handler wrapper to catch promise rejections
 * Use this to wrap async route handlers:
 * 
 * router.get('/path', asyncHandler(async (req, res) => {
 *   // async code here - errors will be caught
 * }));
 */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Not Found handler for undefined routes
 * Should be registered AFTER all routes but BEFORE errorHandler
 */
export function notFoundHandler(req: Request, res: Response): void {
  const requestId = req.headers['x-request-id'] as string | undefined;

  // Content negotiation
  const acceptHeader = req.get('Accept') || '';
  const wantsHtml = acceptHeader.includes('text/html') && !acceptHeader.includes('application/json');

  if (wantsHtml) {
    res.status(404).type('text/html').send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>404 - Not Found</title>
          <style>
            body { font-family: system-ui, sans-serif; text-align: center; padding: 50px; }
            h1 { font-size: 72px; margin: 0; color: #666; }
            p { font-size: 24px; color: #999; }
          </style>
        </head>
        <body>
          <h1>404</h1>
          <p>Page not found</p>
        </body>
      </html>
    `);
  } else {
    res.status(404).json(
      createErrorResponse(
        'NOT_FOUND',
        'Endpoint not found',
        undefined,
        requestId
      )
    );
  }
}

