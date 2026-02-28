/**
 * Terminal Controller
 * Handles HTTP requests for Stripe Terminal endpoints
 *
 * Supports:
 * - Physical card readers (Stripe Terminal hardware)
 * - Tap-to-Pay on iPhone/Android (mobile card payments via NFC)
 * - Stripe Connect for multi-tenant payments
 *
 * All Terminal payments are routed through Stripe Connect to ensure:
 * - Funds go directly to the tenant's connected account
 * - Platform fees are automatically deducted
 * - Proper payment tracking and reconciliation
 */

import { Request, Response } from 'express';
import { paymentService } from '../../../domains/payment/services';
import { orderService } from '../../../domains/order/services';
import { tenantService } from '../../../domains/tenant/services';
import { StripeTerminalAdapter } from '../../../adapters/stripe/stripe-terminal.adapter';
import { logger } from '../../../infrastructure/logging/logger';
import { ConfigurationError, AppError } from '../../../infrastructure/errors';
import { calculatePlatformFee, validateTenantForConnect } from '../../../utils/platform-fee';
import {
  CreateConnectionTokenRequest,
  CreateConnectionTokenResponse,
  CreateTerminalPaymentIntentRequest,
  CreateTerminalPaymentIntentResponse,
  TerminalPaymentStatusResponse,
  CaptureTerminalPaymentRequest,
  CaptureTerminalPaymentResponse,
  CancelTerminalPaymentResponse,
} from './terminal.types';

export class TerminalController {
  private getStripeTerminalAdapter(): StripeTerminalAdapter {
    const apiKey = process.env.STRIPE_SECRET_KEY;
    if (!apiKey) {
      throw new ConfigurationError(
        'STRIPE_SECRET_KEY_NOT_SET',
        'STRIPE_SECRET_KEY environment variable is not set',
        'Die Stripe-Konfiguration ist unvollständig. Bitte kontaktieren Sie den Administrator.'
      );
    }
    return new StripeTerminalAdapter(apiKey);
  }

  /**
   * POST /api/v1/terminal/connection-token
   * Generate a connection token for Terminal SDK
   *
   * Required for:
   * - Initializing Stripe Terminal SDK on mobile devices
   * - Connecting to physical card readers
   * - Enabling Tap-to-Pay functionality
   */
  async createConnectionToken(req: Request, res: Response): Promise<void> {
    try {
      const input: CreateConnectionTokenRequest = req.body;

      const adapter = this.getStripeTerminalAdapter();
      const tokenResponse = await adapter.createConnectionToken(input.location_id);

      const response: CreateConnectionTokenResponse = {
        success: true,
        data: {
          secret: tokenResponse.secret,
          expires_at: tokenResponse.expires_at,
        },
      };

      res.status(200).json(response);
    } catch (error: any) {
      logger.error('Error creating connection token', {
        error: error.message,
        stack: error.stack,
        input: req.body,
      });

      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          error: error.toJSON(),
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'CONNECTION_TOKEN_CREATION_FAILED',
          message: 'Die Verbindung konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
        },
      });
    }
  }

  /**
   * POST /api/v1/terminal/payment-intent
   * Create a Payment Intent for Terminal payment collection with Stripe Connect
   *
   * Flow:
   * 1. Get tenant from request context (via API key or header)
   * 2. Validate tenant has Stripe Connect account
   * 3. Get order and calculate amount
   * 4. Calculate platform fee
   * 5. Create Payment Intent with Connect (destination charge)
   * 6. Store payment in database
   * 7. Return client_secret and connection_token for SDK
   */
  async createTerminalPaymentIntent(req: Request, res: Response): Promise<void> {
    try {
      const input: CreateTerminalPaymentIntentRequest = req.body;

      // Validate required fields
      if (!input.order_id) {
        res.status(400).json({
          success: false,
          error: {
            message: 'order_id is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Get tenant from request context
      const tenantId = (req as any).tenantId;
      if (!tenantId) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Tenant context is required. Please use a tenant API key.',
            code: 'TENANT_CONTEXT_REQUIRED',
          },
        });
        return;
      }

      // Get tenant with Stripe Connect info
      const tenant = await tenantService.getTenantById(tenantId);
      if (!tenant) {
        res.status(404).json({
          success: false,
          error: {
            message: `Tenant ${tenantId} not found`,
            code: 'TENANT_NOT_FOUND',
          },
        });
        return;
      }

      // Validate tenant can accept Connect payments
      const validation = validateTenantForConnect(tenant);
      if (!validation.valid) {
        res.status(400).json({
          success: false,
          error: {
            message: validation.error,
            code: 'STRIPE_CONNECT_NOT_CONFIGURED',
          },
        });
        return;
      }

      // Service filtert bereits nach tenantId - keine redundante Prüfung nötig
      const order = await orderService.getOrderByIdWithItems(input.order_id, tenantId);
      if (!order) {
        res.status(404).json({ success: false, error: { message: `Order ${input.order_id} not found`, code: 'ORDER_NOT_FOUND' } });
        return;
      }

      const amount = input.amount || order.grand_total;
      const currency = input.currency || order.currency || 'EUR';

      // Calculate platform fee
      const platformFeeCents = calculatePlatformFee(amount, tenant);

      // Create Payment Intent with Stripe Connect
      const adapter = this.getStripeTerminalAdapter();
      const paymentIntentResult = await adapter.createTerminalPaymentIntentWithConnect({
        order_id: input.order_id,
        tenant_id: tenantId,
        amount,
        currency,
        destination_account_id: tenant.stripe_connected_account_id!,
        application_fee_amount: platformFeeCents,
        location_id: input.location_id,
        reader_id: input.reader_id,
        description: `Terminal payment for order ${input.order_id}`,
        metadata: {
          ...input.metadata,
          tenant_name: tenant.name,
        },
      });

      // Store payment in database
      const payment = await paymentService.createTerminalPaymentWithConnect({
        order_id: input.order_id,
        tenant_id: tenantId,
        amount,
        currency,
        provider_reference: paymentIntentResult.payment_intent_id,
        client_secret: paymentIntentResult.client_secret,
        destination_account_id: tenant.stripe_connected_account_id!,
        application_fee_amount: platformFeeCents,
        location_id: input.location_id,
        reader_id: input.reader_id,
        metadata: input.metadata,
      });

      logger.info('Terminal payment intent created with Connect', {
        paymentId: payment.id,
        paymentIntentId: paymentIntentResult.payment_intent_id,
        orderId: input.order_id,
        tenantId,
        amount,
        platformFeeCents,
        destinationAccount: tenant.stripe_connected_account_id,
      });

      const response: CreateTerminalPaymentIntentResponse = {
        success: true,
        data: {
          payment_id: payment.id,
          payment_intent_id: paymentIntentResult.payment_intent_id,
          client_secret: paymentIntentResult.client_secret,
          connection_token: paymentIntentResult.connection_token,
          expires_at: paymentIntentResult.expires_at,
          // Stripe Connect info
          tenant_id: tenantId,
          destination_account_id: tenant.stripe_connected_account_id,
          application_fee_amount: platformFeeCents,
        },
      };

      res.status(201).json(response);
    } catch (error: any) {
      logger.error('Error creating terminal payment intent', {
        error: error.message,
        stack: error.stack,
        input: req.body,
        tenantId: (req as any).tenantId,
      });

      if (error instanceof AppError) {
        res.status(error.statusCode).json({
          success: false,
          error: error.toJSON(),
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          code: 'TERMINAL_PAYMENT_INTENT_CREATION_FAILED',
          message:
            'Die Terminal-Zahlung konnte nicht erstellt werden. Bitte versuchen Sie es erneut.',
        },
      });
    }
  }

  /**
   * GET /api/v1/terminal/payment/:paymentId/status
   * Get status of a terminal payment (tenant isolation via Service)
   */
  async getTerminalPaymentStatus(req: Request, res: Response): Promise<void> {
    try {
      const paymentId = req.params.paymentId;
      const tenantId = (req as any).tenantId;

      // Service filtert bereits nach tenantId
      const payment = await paymentService.getPaymentById(paymentId, tenantId);
      if (!payment) {
        res.status(404).json({ success: false, error: { message: `Payment ${paymentId} not found`, code: 'PAYMENT_NOT_FOUND' } });
        return;
      }

      if (!payment.provider_reference) {
        res.status(400).json({ success: false, error: { message: 'Payment has no provider reference', code: 'INVALID_PAYMENT' } });
        return;
      }

      const adapter = this.getStripeTerminalAdapter();
      const stripeStatus = await adapter.getPaymentIntentStatus(payment.provider_reference);

      res.status(200).json({
        success: true,
        data: {
          payment_id: payment.id,
          payment_intent_id: payment.provider_reference,
          status: stripeStatus.status,
          amount: stripeStatus.amount,
          currency: stripeStatus.currency,
          tenant_id: payment.tenant_id || undefined,
          application_fee_amount: (payment as any).platform_fee_amount ? Math.round((payment as any).platform_fee_amount * 100) : undefined,
          net_amount_to_tenant: (payment as any).net_amount_to_tenant,
        },
      } as TerminalPaymentStatusResponse);
    } catch (error: any) {
      logger.error('Error getting terminal payment status', { error: error.message, paymentId: req.params.paymentId });
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ success: false, error: error.toJSON() });
        return;
      }
      res.status(500).json({ success: false, error: { code: 'TERMINAL_PAYMENT_STATUS_FAILED', message: 'Status konnte nicht abgerufen werden.' } });
    }
  }

  /**
   * POST /api/v1/terminal/payment/:paymentId/capture
   * Capture an authorized Terminal payment (tenant isolation via Service)
   */
  async captureTerminalPayment(req: Request, res: Response): Promise<void> {
    try {
      const paymentId = req.params.paymentId;
      const input: CaptureTerminalPaymentRequest = req.body;
      const tenantId = (req as any).tenantId;

      // Service filtert bereits nach tenantId
      const payment = await paymentService.getPaymentById(paymentId, tenantId);
      if (!payment) {
        res.status(404).json({ success: false, error: { message: `Payment ${paymentId} not found`, code: 'PAYMENT_NOT_FOUND' } });
        return;
      }

      if (!payment.provider_reference) {
        res.status(400).json({ success: false, error: { message: 'Payment has no provider reference', code: 'INVALID_PAYMENT' } });
        return;
      }

      const adapter = this.getStripeTerminalAdapter();
      const captureResult = await adapter.capturePaymentIntentWithConnect(payment.provider_reference, input.amount);
      await paymentService.updatePaymentAfterCapture(paymentId, captureResult.captured_amount, undefined);

      logger.info('Terminal payment captured', { paymentId, paymentIntentId: payment.provider_reference, capturedAmount: captureResult.captured_amount });

      res.status(200).json({
        success: true,
        data: {
          payment_id: paymentId,
          payment_intent_id: payment.provider_reference,
          captured_amount: captureResult.captured_amount,
          application_fee_amount: captureResult.application_fee_amount ? Math.round(captureResult.application_fee_amount * 100) : undefined,
          status: 'succeeded',
        },
      } as CaptureTerminalPaymentResponse);
    } catch (error: any) {
      logger.error('Error capturing terminal payment', { error: error.message, paymentId: req.params.paymentId });
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ success: false, error: error.toJSON() });
        return;
      }
      res.status(500).json({ success: false, error: { code: 'TERMINAL_PAYMENT_CAPTURE_FAILED', message: 'Capture fehlgeschlagen.' } });
    }
  }

  /**
   * POST /api/v1/terminal/payment/:paymentId/cancel
   * Cancel an uncaptured Terminal payment (tenant isolation via Service)
   */
  async cancelTerminalPayment(req: Request, res: Response): Promise<void> {
    try {
      const paymentId = req.params.paymentId;
      const tenantId = (req as any).tenantId;

      // Service filtert bereits nach tenantId
      const payment = await paymentService.getPaymentById(paymentId, tenantId);
      if (!payment) {
        res.status(404).json({ success: false, error: { message: `Payment ${paymentId} not found`, code: 'PAYMENT_NOT_FOUND' } });
        return;
      }

      if (!payment.provider_reference) {
        res.status(400).json({ success: false, error: { message: 'Payment has no provider reference', code: 'INVALID_PAYMENT' } });
        return;
      }

      const adapter = this.getStripeTerminalAdapter();
      await adapter.cancelPaymentIntent(payment.provider_reference);
      await paymentService.cancelTerminalPayment(paymentId, 'Cancelled via API');

      logger.info('Terminal payment cancelled', { paymentId, paymentIntentId: payment.provider_reference });

      res.status(200).json({
        success: true,
        data: { payment_id: paymentId, payment_intent_id: payment.provider_reference, status: 'cancelled' },
      } as CancelTerminalPaymentResponse);
    } catch (error: any) {
      logger.error('Error cancelling terminal payment', { error: error.message, paymentId: req.params.paymentId });
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ success: false, error: error.toJSON() });
        return;
      }
      res.status(500).json({ success: false, error: { code: 'TERMINAL_PAYMENT_CANCEL_FAILED', message: 'Stornierung fehlgeschlagen.' } });
    }
  }
}

export const terminalController = new TerminalController();
