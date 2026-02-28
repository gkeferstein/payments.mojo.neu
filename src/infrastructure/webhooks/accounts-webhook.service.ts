/**
 * Accounts Webhook Service
 * Sends webhooks to accounts.mojo for billing events
 *
 * Events:
 * - subscription.created
 * - subscription.updated
 * - subscription.cancelled
 * - payment.succeeded
 * - payment.failed
 * - entitlement.granted
 * - entitlement.revoked
 * 
 * Features:
 * - Retry with exponential backoff
 * - Circuit breaker for resilience
 * - HMAC signature verification
 */

import crypto from 'crypto';
import { logger } from '../logging/logger';
import { circuitBreakers, CircuitOpenError } from '../../utils/circuit-breaker';

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, any>;
}

interface WebhookConfig {
  url: string | null;
  secret: string | null;
  timeout: number;
  retries: number;
}

class AccountsWebhookService {
  private config: WebhookConfig;

  constructor() {
    this.config = {
      url: process.env.WEBHOOK_URL_ACCOUNTS || null,
      secret: process.env.WEBHOOK_SECRET_ACCOUNTS || null,
      timeout: parseInt(process.env.WEBHOOK_TIMEOUT_MS || '5000', 10),
      retries: parseInt(process.env.WEBHOOK_RETRIES || '3', 10),
    };

    if (this.config.url) {
      logger.info('Accounts webhook service initialized', {
        url: this.config.url,
        timeout: this.config.timeout,
        retries: this.config.retries,
      });
    } else {
      logger.warn('Accounts webhook service: WEBHOOK_URL_ACCOUNTS not configured');
    }
  }

  /**
   * Check if webhooks are configured
   */
  isConfigured(): boolean {
    return !!this.config.url;
  }

  /**
   * Generate HMAC signature for webhook payload
   */
  private generateSignature(payload: string): string | null {
    if (!this.config.secret) {
      return null;
    }

    const hmac = crypto.createHmac('sha256', this.config.secret);
    hmac.update(payload);
    return hmac.digest('hex');
  }

  /**
   * Send webhook to accounts.mojo with circuit breaker protection
   */
  async send(event: string, data: Record<string, any>): Promise<boolean> {
    if (!this.config.url) {
      logger.debug('Webhook not sent: WEBHOOK_URL_ACCOUNTS not configured', { event });
      return false;
    }

    try {
      // Use circuit breaker for resilience
      return await circuitBreakers.accounts.execute(() => this.sendInternal(event, data));
    } catch (error: any) {
      if (error instanceof CircuitOpenError) {
        logger.warn('Accounts webhook skipped: circuit breaker open', {
          event,
          openedAt: error.openedAt,
          resetTimeout: error.resetTimeout,
        });
        return false;
      }
      throw error;
    }
  }

  /**
   * Internal send method (without circuit breaker)
   */
  private async sendInternal(event: string, data: Record<string, any>): Promise<boolean> {
    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data,
    };

    const payloadString = JSON.stringify(payload);
    const signature = this.generateSignature(payloadString);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Event': event,
      'X-Webhook-Timestamp': payload.timestamp,
    };

    if (signature) {
      headers['X-Webhook-Signature'] = signature;
    }

    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= this.config.retries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

        const response = await fetch(this.config.url!, {
          method: 'POST',
          headers,
          body: payloadString,
          signal: controller.signal,
        });

        clearTimeout(timeoutId);

        if (response.ok) {
          logger.info('Webhook sent successfully', {
            event,
            url: this.config.url,
            attempt,
            status: response.status,
          });
          return true;
        }

        const errorBody = await response.text().catch(() => 'Unknown error');
        logger.warn('Webhook failed with non-2xx status', {
          event,
          url: this.config.url,
          attempt,
          status: response.status,
          body: errorBody,
        });

        lastError = new Error(`HTTP ${response.status}: ${errorBody}`);
      } catch (error: any) {
        lastError = error;
        logger.warn('Webhook request failed', {
          event,
          url: this.config.url,
          attempt,
          error: error.message,
        });
      }

      // Wait before retry (exponential backoff)
      if (attempt < this.config.retries) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    // Throw error to trip the circuit breaker
    logger.error('Webhook failed after all retries', {
      event,
      url: this.config.url,
      retries: this.config.retries,
      error: lastError?.message,
    });

    throw lastError || new Error('Webhook failed after all retries');
  }

  // ==========================================
  // Subscription Events
  // ==========================================

  async sendSubscriptionCreated(
    userId: string,
    tenantId: string,
    subscriptionData: Record<string, any>
  ): Promise<boolean> {
    return this.send('subscription.created', {
      userId,
      tenantId,
      subscription: subscriptionData,
    });
  }

  async sendSubscriptionUpdated(
    userId: string,
    tenantId: string,
    subscriptionData: Record<string, any>
  ): Promise<boolean> {
    return this.send('subscription.updated', {
      userId,
      tenantId,
      subscription: subscriptionData,
    });
  }

  async sendSubscriptionCancelled(
    userId: string,
    tenantId: string,
    subscriptionId: string
  ): Promise<boolean> {
    return this.send('subscription.cancelled', {
      userId,
      tenantId,
      subscriptionId,
    });
  }

  // ==========================================
  // Payment Events
  // ==========================================

  async sendPaymentSucceeded(
    userId: string,
    tenantId: string,
    paymentData: Record<string, any>
  ): Promise<boolean> {
    return this.send('payment.succeeded', {
      userId,
      tenantId,
      payment: paymentData,
    });
  }

  async sendPaymentFailed(
    userId: string,
    tenantId: string,
    paymentData: Record<string, any>
  ): Promise<boolean> {
    return this.send('payment.failed', {
      userId,
      tenantId,
      payment: paymentData,
    });
  }

  // ==========================================
  // Entitlement Events
  // ==========================================

  async sendEntitlementGranted(
    userId: string,
    tenantId: string,
    entitlementData: Record<string, any>
  ): Promise<boolean> {
    return this.send('entitlement.granted', {
      userId,
      tenantId,
      entitlement: entitlementData,
    });
  }

  async sendEntitlementRevoked(
    userId: string,
    tenantId: string,
    entitlementId: string
  ): Promise<boolean> {
    return this.send('entitlement.revoked', {
      userId,
      tenantId,
      entitlementId,
    });
  }

  // ==========================================
  // Tenant Stripe Connect Events
  // ==========================================

  /**
   * Send tenant.stripe_connect.status_changed event
   * Notifies accounts.mojo when Stripe Connect status changes
   */
  async sendTenantStripeConnectStatusChanged(
    clerkUserId: string | null,
    tenantId: string,
    oldStatus: string,
    newStatus: string,
    canReceivePayments: boolean
  ): Promise<boolean> {
    return this.send('tenant.stripe_connect.status_changed', {
      clerkUserId,
      tenantId,
      oldStatus,
      newStatus,
      canReceivePayments,
    });
  }
}

// Singleton export
export const accountsWebhookService = new AccountsWebhookService();
