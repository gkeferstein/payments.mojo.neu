/**
 * Sentry Error Tracking Service
 * 
 * Initializes and configures Sentry for error tracking.
 * Only active if SENTRY_DSN is set in environment variables.
 */

import * as Sentry from '@sentry/node';
import { logger } from '../logging/logger';

let isInitialized = false;

/**
 * Initialize Sentry if DSN is configured
 */
export function initializeSentry(): void {
  const dsn = process.env.SENTRY_DSN;
  
  if (!dsn) {
    logger.debug('Sentry not initialized: SENTRY_DSN not set');
    return;
  }

  try {
    const environment = process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development';
    
    Sentry.init({
      dsn,
      environment,
      tracesSampleRate: environment === 'production' ? 0.1 : 1.0, // 10% in production, 100% in dev
      profilesSampleRate: environment === 'production' ? 0.1 : 1.0,
      
      // Filter out health check endpoints
      ignoreErrors: [
        'Request timeout',
        'ECONNRESET',
        'ECONNREFUSED',
      ],
      
      beforeSend(event: Sentry.ErrorEvent, _hint: Sentry.EventHint): Sentry.ErrorEvent | null {
        // Don't send events in test environment
        if (process.env.NODE_ENV === 'test') {
          return null;
        }
        
        // Filter out non-critical errors in development
        if (environment === 'development' && event.level === 'info') {
          return null;
        }
        
        return event;
      },
    });

    isInitialized = true;
    logger.info('Sentry initialized', { environment });
  } catch (error: any) {
    logger.error('Failed to initialize Sentry', { error: error.message });
  }
}

/**
 * Check if Sentry is initialized
 */
export function isSentryActive(): boolean {
  return isInitialized;
}

/**
 * Capture an exception to Sentry
 */
export function captureException(
  error: Error,
  context?: {
    userId?: string;
    tenantId?: string;
    requestId?: string;
    path?: string;
    method?: string;
    [key: string]: any;
  }
): void {
  if (!isInitialized) {
    return;
  }

  try {
    // Set user context if provided
    if (context?.userId || context?.tenantId) {
      Sentry.setUser({
        id: context.userId,
        tenantId: context.tenantId,
      });
    }

    // Set additional context
    if (context) {
      Sentry.setContext('request', {
        requestId: context.requestId,
        path: context.path,
        method: context.method,
        ...Object.fromEntries(
          Object.entries(context).filter(([key]) => 
            !['userId', 'tenantId'].includes(key)
          )
        ),
      });
    }

    Sentry.captureException(error);
  } catch (sentryError: any) {
    // Don't let Sentry errors break the application
    logger.error('Failed to capture exception to Sentry', {
      error: sentryError.message,
      originalError: error.message,
    });
  }
}

/**
 * Capture a message to Sentry
 */
export function captureMessage(
  message: string,
  level: Sentry.SeverityLevel = 'info',
  context?: Record<string, any>
): void {
  if (!isInitialized) {
    return;
  }

  try {
    if (context) {
      Sentry.setContext('additional', context);
    }

    Sentry.captureMessage(message, level);
  } catch (sentryError: any) {
    logger.error('Failed to capture message to Sentry', {
      error: sentryError.message,
    });
  }
}

/**
 * Set user context for all subsequent events
 */
export function setUser(user: { id?: string; email?: string; tenantId?: string }): void {
  if (!isInitialized) {
    return;
  }

  try {
    Sentry.setUser({
      id: user.id,
      email: user.email,
      tenantId: user.tenantId,
    });
  } catch (error: any) {
    logger.error('Failed to set Sentry user context', { error: error.message });
  }
}

/**
 * Clear user context
 */
export function clearUser(): void {
  if (!isInitialized) {
    return;
  }

  try {
    Sentry.setUser(null);
  } catch (error: any) {
    logger.error('Failed to clear Sentry user context', { error: error.message });
  }
}

