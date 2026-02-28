/**
 * Campus Webhook Service
 * Sends webhooks to campus.mojo for course entitlement events
 *
 * Events:
 * - payment.completed - Course access granted
 * - payment.refunded - Course access revoked
 * - subscription.cancelled - Course access revoked
 *
 * Campus.mojo expects a specific payload format with courseId
 * 
 * Features:
 * - Retry with exponential backoff
 * - Circuit breaker for resilience
 * - HMAC signature verification
 */

import crypto from 'crypto';
import { logger } from '../logging/logger';
import { ResourceType } from '../../domains/product/models';
import { circuitBreakers, CircuitOpenError } from '../../utils/circuit-breaker';

export interface CampusWebhookPayload {
  event: 'payment.completed' | 'payment.refunded' | 'subscription.cancelled';
  data: {
    userId?: string;
    email?: string;
    courseId: string;
    paymentId?: string;
    validUntil?: string;
  };
}

interface WebhookConfig {
  url: string | null;
  secret: string | null;
  timeout: number;
  retries: number;
}

class CampusWebhookService {
  private config: WebhookConfig;

  constructor() {
    this.config = {
      url: process.env.WEBHOOK_URL_CAMPUS || null,
      secret: process.env.WEBHOOK_SECRET_CAMPUS || null,
      timeout: parseInt(process.env.WEBHOOK_TIMEOUT_MS || '5000', 10),
      retries: parseInt(process.env.WEBHOOK_RETRIES || '3', 10),
    };

    if (this.config.url) {
      logger.info('Campus webhook service initialized', {
        url: this.config.url,
        timeout: this.config.timeout,
        retries: this.config.retries,
      });
    } else {
      logger.warn('Campus webhook service: WEBHOOK_URL_CAMPUS not configured');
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
   * Send webhook to campus.mojo with circuit breaker protection
   * 
   * If the campus.mojo service is consistently failing, the circuit breaker
   * will open and fail fast to prevent cascading failures.
   */
  async send(payload: CampusWebhookPayload): Promise<boolean> {
    if (!this.config.url) {
      logger.debug('Campus webhook not sent: WEBHOOK_URL_CAMPUS not configured', {
        event: payload.event,
      });
      return false;
    }

    try {
      // Use circuit breaker for resilience
      return await circuitBreakers.campus.execute(() => this.sendInternal(payload));
    } catch (error: any) {
      if (error instanceof CircuitOpenError) {
        logger.warn('Campus webhook skipped: circuit breaker open', {
          event: payload.event,
          courseId: payload.data.courseId,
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
  private async sendInternal(payload: CampusWebhookPayload): Promise<boolean> {
    const payloadString = JSON.stringify(payload);
    const signature = this.generateSignature(payloadString);

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Webhook-Event': payload.event,
      'X-Webhook-Timestamp': new Date().toISOString(),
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
          logger.info('Campus webhook sent successfully', {
            event: payload.event,
            courseId: payload.data.courseId,
            url: this.config.url,
            attempt,
            status: response.status,
          });
          return true;
        }

        const errorBody = await response.text().catch(() => 'Unknown error');
        logger.warn('Campus webhook failed with non-2xx status', {
          event: payload.event,
          url: this.config.url,
          attempt,
          status: response.status,
          body: errorBody,
        });

        lastError = new Error(`HTTP ${response.status}: ${errorBody}`);
      } catch (error: any) {
        lastError = error;
        logger.warn('Campus webhook request failed', {
          event: payload.event,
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
    logger.error('Campus webhook failed after all retries', {
      event: payload.event,
      url: this.config.url,
      retries: this.config.retries,
      error: lastError?.message,
    });

    throw lastError || new Error('Campus webhook failed after all retries');
  }

  // ==========================================
  // Convenience Methods
  // ==========================================

  /**
   * Notify campus.mojo that a course entitlement was granted
   */
  async sendCourseAccessGranted(
    userId: string,
    courseId: string,
    orderId?: string,
    validUntil?: Date | null
  ): Promise<boolean> {
    return this.send({
      event: 'payment.completed',
      data: {
        userId,
        courseId,
        paymentId: orderId,
        validUntil: validUntil?.toISOString(),
      },
    });
  }

  /**
   * Notify campus.mojo that a course entitlement was revoked (refund)
   */
  async sendCourseAccessRevoked(
    userId: string,
    courseId: string,
    reason: 'refund' | 'subscription_cancelled' = 'refund'
  ): Promise<boolean> {
    const event =
      reason === 'subscription_cancelled' ? 'subscription.cancelled' : 'payment.refunded';

    return this.send({
      event,
      data: {
        userId,
        courseId,
      },
    });
  }

  /**
   * Check if an entitlement should trigger a campus webhook
   * (only course entitlements need to be forwarded)
   */
  shouldForwardToCampus(resourceType: ResourceType): boolean {
    return resourceType === ResourceType.COURSE;
  }
}

// Singleton export
export const campusWebhookService = new CampusWebhookService();
