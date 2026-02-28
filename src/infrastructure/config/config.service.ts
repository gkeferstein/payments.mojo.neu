/**
 * Configuration Service
 * Centralized configuration management with environment variable support
 */

export class ConfigService {
  /**
   * Check if system is running in sandbox/test mode
   * When true, no real payments are processed and callbacks are only logged
   */
  static isSandboxMode(): boolean {
    return process.env.SANDBOX_MODE === 'true' || process.env.SANDBOX_MODE === '1';
  }

  /**
   * Get Stripe API key (test or live depending on mode)
   */
  static getStripeApiKey(): string | null {
    if (this.isSandboxMode()) {
      // In sandbox mode, prefer STRIPE_TEST_SECRET_KEY, but fallback to STRIPE_SECRET_KEY for convenience
      return process.env.STRIPE_TEST_SECRET_KEY || process.env.STRIPE_SECRET_KEY || null;
    }
    return process.env.STRIPE_SECRET_KEY || null;
  }

  /**
   * Get Stripe webhook secret
   */
  static getStripeWebhookSecret(): string | null {
    if (this.isSandboxMode()) {
      return process.env.STRIPE_TEST_WEBHOOK_SECRET || null;
    }
    return process.env.STRIPE_WEBHOOK_SECRET || null;
  }

  /**
   * Get Stripe publishable key (test or live depending on mode)
   */
  static getStripePublishableKey(): string | null {
    if (this.isSandboxMode()) {
      // In sandbox mode, prefer STRIPE_TEST_PUBLISHABLE_KEY, but fallback to STRIPE_PUBLISHABLE_KEY for convenience
      return process.env.STRIPE_TEST_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY || null;
    }
    return process.env.STRIPE_PUBLISHABLE_KEY || null;
  }

  /**
   * Check if callbacks should be sent (false in sandbox mode)
   */
  static shouldSendCallbacks(): boolean {
    return !this.isSandboxMode();
  }

  /**
   * Get default country for Stripe Connect accounts
   * Defaults to 'DE' (Germany) if not configured
   */
  static getStripeConnectDefaultCountry(): string {
    return process.env.STRIPE_CONNECT_DEFAULT_COUNTRY || 'DE';
  }

  /**
   * Get Sentry DSN
   */
  static getSentryDsn(): string | null {
    return process.env.SENTRY_DSN || null;
  }

  /**
   * Get Sentry environment
   */
  static getSentryEnvironment(): string {
    return process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'development';
  }
}
