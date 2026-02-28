/**
 * Circuit Breaker Pattern Implementation
 * 
 * Prevents cascading failures when external services are unavailable.
 * 
 * States:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Service is down, requests fail fast without calling the service
 * - HALF_OPEN: Testing if service has recovered
 * 
 * Usage:
 *   const breaker = new CircuitBreaker({
 *     name: 'stripe-api',
 *     failureThreshold: 5,
 *     resetTimeout: 30000,
 *   });
 *   
 *   const result = await breaker.execute(() => stripeClient().charges.retrieve(id));
 */

import { logger } from '../infrastructure/logging/logger';

/**
 * Circuit breaker states
 */
export enum CircuitState {
  CLOSED = 'CLOSED',     // Normal operation
  OPEN = 'OPEN',         // Failing fast
  HALF_OPEN = 'HALF_OPEN', // Testing recovery
}

/**
 * Circuit breaker configuration
 */
export interface CircuitBreakerOptions {
  /** Name for logging purposes */
  name: string;
  /** Number of failures before opening the circuit */
  failureThreshold?: number;
  /** Time in ms before attempting reset (moving to HALF_OPEN) */
  resetTimeout?: number;
  /** Number of successful calls in HALF_OPEN before closing */
  successThreshold?: number;
  /** Optional timeout for each call in ms */
  callTimeout?: number;
  /** Error types that should NOT trip the breaker (e.g., validation errors) */
  excludedErrors?: string[];
}

/**
 * Circuit breaker statistics
 */
export interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  lastFailure: Date | null;
  lastSuccess: Date | null;
  totalCalls: number;
  failedCalls: number;
  openedAt: Date | null;
}

/**
 * Error thrown when circuit is open
 */
export class CircuitOpenError extends Error {
  constructor(
    public readonly circuitName: string,
    public readonly openedAt: Date,
    public readonly resetTimeout: number
  ) {
    super(`Circuit breaker "${circuitName}" is OPEN. Service unavailable.`);
    this.name = 'CircuitOpenError';
  }
}

/**
 * Circuit Breaker implementation
 */
export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failures = 0;
  private successes = 0;
  private lastFailure: Date | null = null;
  private lastSuccess: Date | null = null;
  private openedAt: Date | null = null;
  private totalCalls = 0;
  private failedCalls = 0;

  private readonly name: string;
  private readonly failureThreshold: number;
  private readonly resetTimeout: number;
  private readonly successThreshold: number;
  private readonly callTimeout: number | null;
  private readonly excludedErrors: Set<string>;

  constructor(options: CircuitBreakerOptions) {
    this.name = options.name;
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeout = options.resetTimeout ?? 30000; // 30 seconds
    this.successThreshold = options.successThreshold ?? 2;
    this.callTimeout = options.callTimeout ?? null;
    this.excludedErrors = new Set(options.excludedErrors ?? []);
  }

  /**
   * Execute a function through the circuit breaker
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalCalls++;

    // Check if circuit should move from OPEN to HALF_OPEN
    if (this.state === CircuitState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.transitionTo(CircuitState.HALF_OPEN);
      } else {
        this.failedCalls++;
        throw new CircuitOpenError(this.name, this.openedAt!, this.resetTimeout);
      }
    }

    try {
      // Execute with optional timeout
      const result = this.callTimeout
        ? await this.executeWithTimeout(fn, this.callTimeout)
        : await fn();

      this.onSuccess();
      return result;
    } catch (error: any) {
      this.onFailure(error);
      throw error;
    }
  }

  /**
   * Execute function with timeout
   */
  private async executeWithTimeout<T>(fn: () => Promise<T>, timeout: number): Promise<T> {
    return Promise.race([
      fn(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`Call timed out after ${timeout}ms`)), timeout)
      ),
    ]);
  }

  /**
   * Handle successful call
   */
  private onSuccess(): void {
    this.lastSuccess = new Date();
    this.successes++;

    if (this.state === CircuitState.HALF_OPEN) {
      if (this.successes >= this.successThreshold) {
        this.transitionTo(CircuitState.CLOSED);
      }
    } else if (this.state === CircuitState.CLOSED) {
      // Reset failure count on success when closed
      this.failures = 0;
    }
  }

  /**
   * Handle failed call
   */
  private onFailure(error: any): void {
    // Check if error should be excluded from breaker logic
    if (this.shouldExcludeError(error)) {
      return;
    }

    this.lastFailure = new Date();
    this.failures++;
    this.failedCalls++;

    if (this.state === CircuitState.HALF_OPEN) {
      // Any failure in half-open reopens the circuit
      this.transitionTo(CircuitState.OPEN);
    } else if (this.state === CircuitState.CLOSED) {
      if (this.failures >= this.failureThreshold) {
        this.transitionTo(CircuitState.OPEN);
      }
    }
  }

  /**
   * Check if error should be excluded from breaker logic
   */
  private shouldExcludeError(error: any): boolean {
    const errorName = error.name || error.constructor?.name || '';
    const errorCode = error.code || error.type || '';
    
    return (
      this.excludedErrors.has(errorName) ||
      this.excludedErrors.has(errorCode) ||
      // Exclude client errors (4xx) - these are not service failures
      (error.statusCode && error.statusCode >= 400 && error.statusCode < 500)
    );
  }

  /**
   * Check if enough time has passed to attempt reset
   */
  private shouldAttemptReset(): boolean {
    if (!this.openedAt) return true;
    return Date.now() - this.openedAt.getTime() >= this.resetTimeout;
  }

  /**
   * Transition to new state
   */
  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;

    if (newState === CircuitState.OPEN) {
      this.openedAt = new Date();
      this.successes = 0;
      logger.warn(`Circuit breaker "${this.name}" OPENED`, {
        failures: this.failures,
        threshold: this.failureThreshold,
        resetTimeout: this.resetTimeout,
      });
    } else if (newState === CircuitState.CLOSED) {
      this.failures = 0;
      this.successes = 0;
      this.openedAt = null;
      logger.info(`Circuit breaker "${this.name}" CLOSED (recovered)`, {
        previousState: oldState,
      });
    } else if (newState === CircuitState.HALF_OPEN) {
      this.successes = 0;
      logger.info(`Circuit breaker "${this.name}" HALF_OPEN (testing recovery)`, {
        timeSinceOpen: this.openedAt ? Date.now() - this.openedAt.getTime() : 0,
      });
    }
  }

  /**
   * Get current state
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Get statistics
   */
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      lastFailure: this.lastFailure,
      lastSuccess: this.lastSuccess,
      totalCalls: this.totalCalls,
      failedCalls: this.failedCalls,
      openedAt: this.openedAt,
    };
  }

  /**
   * Force open the circuit (for testing or manual intervention)
   */
  forceOpen(): void {
    this.transitionTo(CircuitState.OPEN);
    logger.warn(`Circuit breaker "${this.name}" force opened`);
  }

  /**
   * Force close the circuit (for testing or manual intervention)
   */
  forceClose(): void {
    this.transitionTo(CircuitState.CLOSED);
    logger.info(`Circuit breaker "${this.name}" force closed`);
  }

  /**
   * Reset all statistics
   */
  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.lastFailure = null;
    this.lastSuccess = null;
    this.openedAt = null;
    this.totalCalls = 0;
    this.failedCalls = 0;
    logger.info(`Circuit breaker "${this.name}" reset`);
  }
}

/**
 * Registry for managing multiple circuit breakers
 */
class CircuitBreakerRegistry {
  private breakers: Map<string, CircuitBreaker> = new Map();

  /**
   * Get or create a circuit breaker
   */
  getOrCreate(options: CircuitBreakerOptions): CircuitBreaker {
    let breaker = this.breakers.get(options.name);
    if (!breaker) {
      breaker = new CircuitBreaker(options);
      this.breakers.set(options.name, breaker);
    }
    return breaker;
  }

  /**
   * Get circuit breaker by name
   */
  get(name: string): CircuitBreaker | undefined {
    return this.breakers.get(name);
  }

  /**
   * Get all circuit breaker statistics
   */
  getAllStats(): Record<string, CircuitBreakerStats> {
    const stats: Record<string, CircuitBreakerStats> = {};
    for (const [name, breaker] of this.breakers) {
      stats[name] = breaker.getStats();
    }
    return stats;
  }

  /**
   * Reset all circuit breakers
   */
  resetAll(): void {
    for (const breaker of this.breakers.values()) {
      breaker.reset();
    }
  }
}

// Global registry instance
export const circuitBreakerRegistry = new CircuitBreakerRegistry();

/**
 * Pre-configured circuit breakers for common services
 */
export const circuitBreakers = {
  stripe: circuitBreakerRegistry.getOrCreate({
    name: 'stripe-api',
    failureThreshold: 5,
    resetTimeout: 30000, // 30 seconds
    successThreshold: 2,
    callTimeout: 30000, // 30 second timeout per call
    excludedErrors: ['StripeCardError', 'StripeInvalidRequestError'], // Client errors
  }),

  webhook: circuitBreakerRegistry.getOrCreate({
    name: 'webhook-delivery',
    failureThreshold: 3,
    resetTimeout: 60000, // 1 minute
    successThreshold: 1,
    callTimeout: 10000, // 10 second timeout
  }),

  campus: circuitBreakerRegistry.getOrCreate({
    name: 'campus-api',
    failureThreshold: 5,
    resetTimeout: 60000, // 1 minute
    successThreshold: 2,
    callTimeout: 15000, // 15 second timeout
  }),

  accounts: circuitBreakerRegistry.getOrCreate({
    name: 'accounts-api',
    failureThreshold: 5,
    resetTimeout: 60000, // 1 minute
    successThreshold: 2,
    callTimeout: 15000, // 15 second timeout
  }),

  auth: circuitBreakerRegistry.getOrCreate({
    name: 'auth-api',
    failureThreshold: 5,
    resetTimeout: 60000, // 1 minute
    successThreshold: 2,
    callTimeout: 15000, // 15 second timeout
  }),
};

