/**
 * Channels Controller
 * Handles HTTP requests for channel-specific endpoints
 */

import { Request, Response } from 'express';
import { checkoutService } from '../../../domains/checkout/services';
import { CreateCheckoutInput } from '../../../domains/checkout/models';
import { tenantService } from '../../../domains/tenant/services';
import { validateTenantForConnect } from '../../../utils/platform-fee';
import { logger } from '../../../infrastructure/logging/logger';

export class ChannelsController {
  /**
   * POST /api/v1/channels/:channel/checkout
   * Channel-spezifischer Checkout-Endpoint
   * Unified API für alle Channels (schnelltest, woocommerce, pos, b2b)
   */
  async createCheckout(req: Request, res: Response): Promise<void> {
    try {
      const channel = req.params.channel;
      const input: CreateCheckoutInput = req.body;
      const idempotencyKey = req.headers['idempotency-key'] as string;
      const requestId = (req as any).requestId;
      // Extract tenantId from session or API key (set by optionalAuth middleware)
      const tenantId = (req as any).tenantId;

      // Channel-Validierung
      const validChannels = ['schnelltest', 'woocommerce', 'pos', 'b2b'];
      if (!validChannels.includes(channel)) {
        res.status(400).json({
          success: false,
          error: {
            message: `Invalid channel: ${channel}. Valid channels are: ${validChannels.join(', ')}`,
            code: 'INVALID_CHANNEL',
          },
        });
        return;
      }

      // Validate required fields
      if (!input.customer || !input.customer.email) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Customer email is required',
            code: 'MISSING_CUSTOMER_EMAIL',
          },
        });
        return;
      }

      if (!input.items || input.items.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            message: 'At least one item is required',
            code: 'MISSING_ITEMS',
          },
        });
        return;
      }

      if (!input.payment || !input.payment.provider) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Payment provider is required',
            code: 'MISSING_PAYMENT_PROVIDER',
          },
        });
        return;
      }

      if (!input.return_urls || !input.return_urls.success || !input.return_urls.cancel) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Return URLs (success and cancel) are required',
            code: 'MISSING_RETURN_URLS',
          },
        });
        return;
      }

      // Validate tenant can accept payments (if tenant context is provided)
      if (tenantId) {
        const tenant = await tenantService.getTenantById(tenantId);
        if (!tenant) {
          res.status(404).json({
            success: false,
            error: {
              message: 'Tenant not found',
              code: 'TENANT_NOT_FOUND',
            },
          });
          return;
        }

        const validation = validateTenantForConnect(tenant);
        if (!validation.valid) {
          res.status(400).json({
            success: false,
            error: {
              message: validation.error,
              code: validation.errorCode || 'TENANT_NOT_ACTIVE',
            },
          });
          return;
        }
      }

      // Log incoming checkout request
      logger.info('Creating channel checkout', {
        channel,
        customerEmail: input.customer.email,
        itemCount: input.items.length,
        provider: input.payment.provider,
        uiMode: input.payment.ui_mode,
        idempotencyKey: idempotencyKey ? idempotencyKey.substring(0, 50) + '...' : undefined,
      });

      // Create checkout (service handles all orchestration)
      // Pass tenantId in metadata so checkout service can use it
      const checkout = await checkoutService.createCheckout(
        {
          ...input,
          channel, // Override channel from URL parameter
          tenant_id: tenantId, // Add tenant_id from session/API key
        } as any, // Type assertion needed as CreateCheckoutInput doesn't have tenant_id
        requestId
      );

      // Log successful checkout creation
      logger.info('Channel checkout created successfully', {
        channel,
        checkoutId: checkout.checkout_id,
        orderId: checkout.order_id,
        paymentId: checkout.payment_id,
        uiMode: checkout.ui_mode,
      });

      res.status(201).json({
        success: true,
        data: checkout,
      });
    } catch (error: any) {
      logger.error('Error creating channel checkout', {
        channel: req.params.channel,
        error: error.message,
        stack: error.stack,
      });
      res.status(400).json({
        success: false,
        error: {
          message: error.message || 'Failed to create checkout',
          code: 'CHECKOUT_CREATION_FAILED',
        },
      });
    }
  }

  /**
   * GET /api/v1/channels/:channel/checkout/:checkoutId/status
   * Get checkout status
   */
  async getCheckoutStatus(req: Request, res: Response): Promise<void> {
    try {
      const { channel, checkoutId } = req.params;

      // Channel-Validierung
      const validChannels = ['schnelltest', 'woocommerce', 'pos', 'b2b'];
      if (!validChannels.includes(channel)) {
        res.status(400).json({
          success: false,
          error: {
            message: `Invalid channel: ${channel}`,
            code: 'INVALID_CHANNEL',
          },
        });
        return;
      }

      const status = await checkoutService.getCheckoutStatus(checkoutId);

      res.status(200).json({
        success: true,
        data: status,
      });
    } catch (error: any) {
      logger.error('Error getting checkout status', {
        channel: req.params.channel,
        checkoutId: req.params.checkoutId,
        error: error.message,
        stack: error.stack,
      });
      res.status(404).json({
        success: false,
        error: {
          message: error.message || 'Checkout not found',
          code: 'CHECKOUT_NOT_FOUND',
        },
      });
    }
  }
}

export const channelsController = new ChannelsController();
