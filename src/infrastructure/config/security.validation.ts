/**
 * Security Validation
 * Validates that production secrets are not using default values
 */

import { logger } from '../logging/logger';

const DEFAULT_SECRETS = [
  'change_me_in_production',
  'change_me',
  'test',
  'secret',
  'password',
  '123456',
  'default-encryption-key-change-in-production', // ENCRYPTION_KEY default
  'default-secret-change-in-production', // CALLBACK_SECRET default
];

/**
 * Validates that a secret is not using a default/insecure value
 */
function isDefaultSecret(value: string | undefined): boolean {
  if (!value) return true;
  const lowerValue = value.toLowerCase();
  return DEFAULT_SECRETS.some((defaultSecret) => lowerValue.includes(defaultSecret));
}

/**
 * Validates all critical secrets and warns if defaults are used
 */
export function validateSecrets(): void {
  // Consider APP_ENV for staging environments
  // If APP_ENV is staging, don't block even if NODE_ENV is production
  const appEnv = process.env.APP_ENV || process.env.NODE_ENV;
  const isProduction = process.env.NODE_ENV === 'production' && appEnv !== 'staging';
  const warnings: string[] = [];

  // Check DB_PASSWORD
  if (isDefaultSecret(process.env.DB_PASSWORD)) {
    warnings.push('DB_PASSWORD is using a default value. Change it in production!');
  }

  // NOTE: API_KEY_SECRET and JWT_SECRET are NOT required:
  // - JWT: Clerk handles JWT validation via CLERK_SECRET_KEY
  // - API_KEY: Tenant keys are stored as SHA256 hashes (no secret needed)

  // Check ENCRYPTION_KEY
  if (isDefaultSecret(process.env.ENCRYPTION_KEY)) {
    warnings.push('ENCRYPTION_KEY is using a default value. Change it in production!');
  }

  // Check CALLBACK_SECRET (optional - only warn, never block)
  // CALLBACK_SECRET is optional and used for callback signatures
  // If not set or using default, it will still work but with less security
  if (process.env.CALLBACK_SECRET && isDefaultSecret(process.env.CALLBACK_SECRET)) {
    // Only warn, don't add to warnings array that blocks deployment
    logger.warn('CALLBACK_SECRET is using a default value. Consider setting a proper secret for production.');
  }

  // Check STRIPE_SECRET_KEY (if set)
  if (process.env.STRIPE_SECRET_KEY && isDefaultSecret(process.env.STRIPE_SECRET_KEY)) {
    warnings.push('STRIPE_SECRET_KEY is using a default value. Change it in production!');
  }

  // Check STRIPE_WEBHOOK_SECRET (if set)
  if (process.env.STRIPE_WEBHOOK_SECRET && isDefaultSecret(process.env.STRIPE_WEBHOOK_SECRET)) {
    warnings.push('STRIPE_WEBHOOK_SECRET is using a default value. Change it in production!');
  }

  // Log warnings
  if (warnings.length > 0) {
    const message = `⚠️  SECURITY WARNING: ${warnings.length} secret(s) using default values:\n${warnings.map((w) => `  - ${w}`).join('\n')}`;

    if (isProduction) {
      logger.error(message);
      logger.error('🚨 PRODUCTION DEPLOYMENT BLOCKED: Default secrets detected!');
      throw new Error(
        'Production deployment blocked: Default secrets detected. Please set proper secrets in environment variables.'
      );
    } else {
      logger.warn(message);
    }
  } else {
    logger.info('✅ All secrets validated - no default values detected');
  }
}

/**
 * Get encryption key with validation
 * @throws Error if ENCRYPTION_KEY is not set or invalid
 */
export function getEncryptionKey(): string {
  const key = process.env.ENCRYPTION_KEY;

  if (!key) {
    throw new Error('ENCRYPTION_KEY is required but not set. Please set it in your .env file.');
  }

  if (key === 'default-encryption-key-change-in-production') {
    throw new Error(
      'ENCRYPTION_KEY is using the default value. Please set a strong encryption key in your .env file.'
    );
  }

  if (key.length < 32) {
    throw new Error(
      `ENCRYPTION_KEY is too short. Minimum length: 32 characters (current: ${key.length})`
    );
  }

  return key;
}

/**
 * Validates database SSL configuration
 */
export function validateDatabaseConfig(): void {
  const isProduction = process.env.NODE_ENV === 'production';
  const dbSsl = process.env.DB_SSL === 'true';
  const dbHost = process.env.DB_HOST || 'localhost';

  // Warn if SSL is disabled in production and DB is not localhost
  if (isProduction && !dbSsl && !dbHost.includes('localhost') && !dbHost.includes('127.0.0.1')) {
    logger.warn(
      `⚠️  SECURITY WARNING: DB_SSL is disabled but DB_HOST is external (${dbHost}). Consider enabling SSL for production!`
    );
  }
}

/**
 * Validates Stripe API key by making a test API call
 * Only validates if STRIPE_SECRET_KEY is set (not required in sandbox mode)
 */
export async function validateStripeApiKey(): Promise<void> {
  const stripeApiKey = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_TEST_SECRET_KEY;

  // Skip validation if no Stripe key is set (e.g., in sandbox mode with mock adapter)
  if (!stripeApiKey) {
    logger.info('Stripe API key not set - skipping validation (sandbox mode or mock adapter)');
    return;
  }

  try {
    const Stripe = (await import('stripe')).default;
    const stripe = new Stripe(stripeApiKey, {
      apiVersion: '2025-02-24.acacia',
    });

    // Make a simple API call to validate the key
    // Using balance.retrieve as it's lightweight and doesn't require any setup
    await stripe.balance.retrieve();

    logger.info('✅ Stripe API key validated successfully');
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error';
    const errorCode = error.code || error.type || 'UNKNOWN';

    // Don't fail startup in development/sandbox mode
    const isProduction = process.env.NODE_ENV === 'production';
    const isSandbox = process.env.SANDBOX_MODE === 'true' || process.env.SANDBOX_MODE === '1';

    if (isProduction && !isSandbox) {
      logger.error('❌ Stripe API key validation failed', {
        error: errorMessage,
        code: errorCode,
      });
      throw new Error(
        `Stripe API key validation failed: ${errorMessage}. Please check your STRIPE_SECRET_KEY environment variable.`
      );
    } else {
      logger.warn('⚠️  Stripe API key validation failed (non-production mode, continuing)', {
        error: errorMessage,
        code: errorCode,
      });
    }
  }
}
