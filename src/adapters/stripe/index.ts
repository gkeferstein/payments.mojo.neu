/**
 * Stripe Adapters - Central Export
 * 
 * Provides a singleton Stripe client instance to avoid:
 * - Multiple client instantiations per request
 * - Potential rate limiting issues
 * - Resource waste
 * 
 * Features:
 * - Singleton pattern for efficiency
 * - Circuit breaker for resilience
 * - Centralized configuration
 * 
 * Usage:
 *   import { getStripeClient, stripeClient, executeWithCircuitBreaker } from './adapters/stripe';
 *   
 *   // Option 1: Use singleton (recommended for most cases)
 *   const stripe = stripeClient();
 *   
 *   // Option 2: Use with circuit breaker protection
 *   const charge = await executeWithCircuitBreaker(() => 
 *     stripeClient().charges.retrieve(id)
 *   );
 */

import Stripe from 'stripe';
import { logger } from '../../infrastructure/logging/logger';
import { circuitBreakers, CircuitOpenError } from '../../utils/circuit-breaker';

// Stripe API version - centralized for consistency
// Note: Must match the API version supported by @types/stripe
export const STRIPE_API_VERSION = '2025-02-24.acacia' as const;

// Singleton instance
let stripeInstance: Stripe | null = null;

/**
 * Configuration options for Stripe client
 */
export interface StripeClientConfig {
  /** Override the default secret key */
  secretKey?: string;
  /** Maximum network retry attempts (default: 3) */
  maxNetworkRetries?: number;
  /** Request timeout in ms (default: 80000) */
  timeout?: number;
}

/**
 * Get or create the singleton Stripe client instance
 * 
 * @param config Optional configuration overrides
 * @returns Stripe client instance
 * @throws Error if STRIPE_SECRET_KEY is not configured
 */
export function getStripeClient(config?: StripeClientConfig): Stripe {
  const secretKey = config?.secretKey || process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error(
      'STRIPE_SECRET_KEY is not configured. Set it in your environment variables.'
    );
  }

  // If we have an existing instance and no custom config, return it
  if (stripeInstance && !config) {
    return stripeInstance;
  }

  // Create new instance with config
  const stripe = new Stripe(secretKey, {
    apiVersion: STRIPE_API_VERSION,
    maxNetworkRetries: config?.maxNetworkRetries ?? 3,
    timeout: config?.timeout ?? 80000, // 80 seconds default
    telemetry: false, // Disable telemetry for privacy
  });

  // Store as singleton if no custom config
  if (!config) {
    stripeInstance = stripe;
    logger.debug('Stripe client singleton initialized');
  }

  return stripe;
}

/**
 * Get the singleton Stripe client
 * Convenience function that throws if not configured
 */
export function stripeClient(): Stripe {
  return getStripeClient();
}

/**
 * Check if Stripe is configured
 */
export function isStripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

/**
 * Get the Stripe publishable key
 */
export function getStripePublishableKey(): string | undefined {
  return process.env.STRIPE_PUBLISHABLE_KEY;
}

/**
 * Reset the singleton instance (mainly for testing)
 */
export function resetStripeClient(): void {
  stripeInstance = null;
}

/**
 * Execute a Stripe API call with circuit breaker protection
 * 
 * Use this for critical operations that should fail fast when Stripe is down.
 * 
 * @example
 * const charge = await executeWithCircuitBreaker(() => 
 *   stripeClient().charges.retrieve(chargeId)
 * );
 */
export async function executeWithCircuitBreaker<T>(
  fn: () => Promise<T>
): Promise<T> {
  return circuitBreakers.stripe.execute(fn);
}

/**
 * Check if Stripe circuit breaker is open
 */
export function isStripeCircuitOpen(): boolean {
  return circuitBreakers.stripe.getState() === 'OPEN';
}

/**
 * Get Stripe circuit breaker stats
 */
export function getStripeCircuitStats() {
  return circuitBreakers.stripe.getStats();
}

// Re-export circuit breaker error for consumers
export { CircuitOpenError };

// Re-export adapters
export { StripeCheckoutAdapter } from './stripe-checkout.adapter';
export { StripeTerminalAdapter } from './stripe-terminal.adapter';
export { StripeConnectAdapter } from './stripe-connect.adapter';
export { StripeMockAdapter } from './stripe-mock.adapter';

