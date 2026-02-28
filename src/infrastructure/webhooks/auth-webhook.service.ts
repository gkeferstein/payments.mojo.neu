/**
 * Auth Webhook Service
 * Sends webhooks to auth.mojo for billing and entitlement events
 *
 * Events:
 * - subscription.created
 * - subscription.updated
 * - subscription.cancelled
 * - payment.succeeded
 * - payment.failed
 * - entitlement.granted
 * - entitlement.revoked
 * - invoice.issued
 * - invoice.paid
 * 
 * Features:
 * - Retry with exponential backoff
 * - Circuit breaker for resilience
 * - HMAC signature verification
 * 
 * This service replaces accounts-webhook.service.ts as account.mojo
 * has been consolidated into auth.mojo
 */

import crypto from 'crypto';
import { logger } from '../logging/logger';
import { circuitBreakers, CircuitOpenError } from '../../utils/circuit-breaker';

export interface WebhookPayload {
  event: string;
  timestamp: string;
  source: 'payments';
  data: Record<string, any>;
}

interface WebhookConfig {
  url: string | null;
  secret: string | null;
  timeout: number;
  retries: number;
}

class AuthWebhookService {
  private config: WebhookConfig;

  constructor() {
    // Support both old WEBHOOK_URL_ACCOUNTS and new WEBHOOK_URL_AUTH
    this.config = {
      url: process.env.WEBHOOK_URL_AUTH || process.env.WEBHOOK_URL_ACCOUNTS || null,
      secret: process.env.WEBHOOK_SECRET_AUTH || process.env.WEBHOOK_SECRET_ACCOUNTS || null,
      timeout: parseInt(process.env.WEBHOOK_TIMEOUT_MS || '5000', 10),
      retries: parseInt(process.env.WEBHOOK_RETRIES || '3', 10),
    };

    if (this.config.url) {
      logger.info('Auth webhook service initialized', {
        url: this.config.url,
        timeout: this.config.timeout,
        retries: this.config.retries,
      });
    } else {
      logger.warn('Auth webhook service: WEBHOOK_URL_AUTH not configured');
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
   * Send webhook to auth.mojo with circuit breaker protection
   */
  async send(event: string, data: Record<string, any>): Promise<boolean> {
    if (!this.config.url) {
      logger.debug('Webhook not sent: WEBHOOK_URL_AUTH not configured', { event });
      return false;
    }

    try {
      // Use circuit breaker for resilience (reuse accounts breaker or create auth)
      const breaker = circuitBreakers.auth || circuitBreakers.accounts;
      if (breaker) {
        return await breaker.execute(() => this.sendInternal(event, data));
      }
      return await this.sendInternal(event, data);
    } catch (error: any) {
      if (error instanceof CircuitOpenError) {
        logger.warn('Auth webhook skipped: circuit breaker open', {
          event,
          openedAt: error.openedAt,
          resetTimeout: error.resetTimeout,
        });
        return false;
      }
      // Don't throw - webhook failures shouldn't break the main flow
      logger.error('Auth webhook failed', { event, error: error.message });
      return false;
    }
  }

  /**
   * Internal send method (without circuit breaker)
   */
  private async sendInternal(event: string, data: Record<string, any>): Promise<boolean> {
    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      source: 'payments',
      data,
    };

    const payloadString = JSON.stringify(payload);
    const signature = this.generateSignature(payloadString);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Event': event,
      'X-Webhook-Timestamp': payload.timestamp,
      'X-Webhook-Source': 'payments',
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
          logger.info('Auth webhook sent successfully', {
            event,
            url: this.config.url,
            attempt,
            status: response.status,
          });
          return true;
        }

        const errorBody = await response.text().catch(() => 'Unknown error');
        logger.warn('Auth webhook failed with non-2xx status', {
          event,
          url: this.config.url,
          attempt,
          status: response.status,
          body: errorBody,
        });

        lastError = new Error(`HTTP ${response.status}: ${errorBody}`);
      } catch (error: any) {
        lastError = error;
        logger.warn('Auth webhook request failed', {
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

    logger.error('Auth webhook failed after all retries', {
      event,
      url: this.config.url,
      retries: this.config.retries,
      error: lastError?.message,
    });

    // Don't throw - return false to indicate failure without breaking main flow
    return false;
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
      subscription: {
        ...subscriptionData,
        service: 'payments',
      },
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
      subscription: {
        ...subscriptionData,
        service: 'payments',
      },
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
      service: 'payments',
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
      payment: {
        ...paymentData,
        service: 'payments',
      },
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
      payment: {
        ...paymentData,
        service: 'payments',
      },
    });
  }

  // ==========================================
  // Invoice Events
  // ==========================================

  async sendInvoiceIssued(
    userId: string,
    tenantId: string,
    invoiceData: Record<string, any>
  ): Promise<boolean> {
    return this.send('invoice.issued', {
      userId,
      tenantId,
      invoice: {
        ...invoiceData,
        service: 'payments',
      },
    });
  }

  async sendInvoicePaid(
    userId: string,
    tenantId: string,
    invoiceData: Record<string, any>
  ): Promise<boolean> {
    return this.send('invoice.paid', {
      userId,
      tenantId,
      invoice: {
        ...invoiceData,
        service: 'payments',
      },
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
      entitlement: {
        ...entitlementData,
        sourceService: 'payments',
      },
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
      sourceService: 'payments',
    });
  }

  // ==========================================
  // Tenant Stripe Connect Events
  // ==========================================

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
      service: 'payments',
    });
  }
}

// Singleton export
export const authWebhookService = new AuthWebhookService();

// For backwards compatibility, also export as accountsWebhookService
export { authWebhookService as accountsWebhookService };

