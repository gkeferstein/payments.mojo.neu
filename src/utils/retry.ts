/**
 * Retry Utility
 * Provides retry logic for async operations with exponential backoff
 */

import { logger } from '../infrastructure/logging/logger';

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  retryableErrors?: string[];
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  initialDelayMs: 1000,
  maxDelayMs: 10000,
  backoffMultiplier: 2,
  retryableErrors: ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'ECONNREFUSED'],
};

/**
 * Retry an async operation with exponential backoff
 * @param fn The async function to retry
 * @param options Retry configuration options
 * @returns The result of the function
 * @throws The last error if all retries fail
 */
export async function retry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const config = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | null = null;
  let delay = config.initialDelayMs;

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;

      // Check if error is retryable
      const isRetryable =
        config.retryableErrors.some(
          (retryableError) =>
            error.code === retryableError || error.message?.includes(retryableError)
        ) ||
        error.statusCode === 429 || // Rate limit
        error.statusCode === 500 || // Server error
        error.statusCode === 502 || // Bad gateway
        error.statusCode === 503 || // Service unavailable
        error.statusCode === 504; // Gateway timeout

      // Don't retry on last attempt or if error is not retryable
      if (attempt === config.maxAttempts || !isRetryable) {
        throw error;
      }

      // Log retry attempt
      logger.warn('Retrying operation', {
        attempt,
        maxAttempts: config.maxAttempts,
        delay,
        error: error.message,
        errorCode: error.code,
        statusCode: error.statusCode,
      });

      // Wait before retrying
      await new Promise((resolve) => setTimeout(resolve, delay));

      // Calculate next delay with exponential backoff
      delay = Math.min(delay * config.backoffMultiplier, config.maxDelayMs);
    }
  }

  // This should never be reached, but TypeScript needs it
  throw lastError || new Error('Retry failed');
}
