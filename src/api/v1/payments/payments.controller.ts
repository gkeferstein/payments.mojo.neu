/**
 * Payments Controller
 * Handles HTTP requests for payment endpoints
 * 
 * KISS: Tenant-Isolation passiert im Repository (WHERE tenant_id = ?).
 * Zod-Middleware validiert Query/Body - keine redundante manuelle Validierung.
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { paymentService } from '../../../domains/payment/services';
import { PaymentStatus } from '../../../domains/payment/models';
import { extractTenantId } from '../../../utils/request-helpers';
import { validationErrorResponse } from '../../../utils/response-helpers';
import { ListPaymentsQuery, CreatePaymentInput, RefundPaymentInput } from './payments.schemas';

export class PaymentsController {
  /**
   * GET /api/v1/payments
   * List payments (Zod validiert Query, Repository filtert nach tenant_id)
   */
  async listPayments(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      const { status, order_id, provider, from_date, to_date, limit = 50, offset, page = 1 } = req.query as unknown as ListPaymentsQuery;

      const filters: { status?: PaymentStatus; order_id?: string; provider?: string; from_date?: Date; to_date?: Date } = {};
      if (status) filters.status = status as PaymentStatus;
      if (order_id) filters.order_id = order_id;
      if (provider) filters.provider = provider;
      if (from_date) filters.from_date = new Date(from_date);
      if (to_date) filters.to_date = new Date(to_date);

      const pagination = { limit, offset: offset ?? (page - 1) * limit };
      const result = await paymentService.listPayments(tenantId, filters, pagination);

      res.status(200).json({
        success: true,
        data: result.payments,
        meta: { total: result.total, page, limit, offset: pagination.offset },
      });
    } catch (error: any) {
      logger.error('Error listing payments', { error: error.message, tenantId: (req as any).tenantId });
      res.status(500).json({ success: false, error: { message: 'Failed to list payments', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/payments/:id
   * Get payment by ID (tenant isolation via Service)
   */
  async getPaymentById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Payment ID is required');

      const tenantId = extractTenantId(req);
      const payment = await paymentService.getPaymentById(id, tenantId);

      if (!payment) {
        res.status(404).json({ success: false, error: { message: 'Payment not found', code: 'PAYMENT_NOT_FOUND' } });
        return;
      }

      res.status(200).json({ success: true, data: payment });
    } catch (error: any) {
      logger.error('Error getting payment', { error: error.message, paymentId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get payment', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * POST /api/v1/payments
   * Create payment (Zod validiert Body)
   */
  async createPayment(req: Request, res: Response): Promise<void> {
    try {
      const tenantId = extractTenantId(req);
      const body = req.body as CreatePaymentInput;

      const payment = await paymentService.createPayment({
        order_id: body.order_id,
        tenant_id: tenantId,
        amount: body.amount,
        currency: body.currency,
        provider: body.provider,
        method: body.method || body.payment_method,
        provider_reference: body.provider_reference,
        status: body.status as PaymentStatus | undefined,
        metadata: body.metadata,
      });

      res.status(201).json({ success: true, data: payment });
    } catch (error: any) {
      logger.error('Error creating payment', { error: error.message });
      res.status(500).json({ success: false, error: { message: 'Failed to create payment', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/payments/order/:orderId
   * Get payments for order
   */
  async getPaymentsByOrderId(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;
      if (!orderId) return validationErrorResponse(res, 'Order ID is required');

      const tenantId = extractTenantId(req);
      const payments = await paymentService.getPaymentsByOrderId(orderId, tenantId);

      res.status(200).json({ success: true, data: payments });
    } catch (error: any) {
      logger.error('Error getting payments by order ID', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({ success: false, error: { message: 'Failed to get payments', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * GET /api/v1/payments/:id/history
   * Get payment history
   */
  async getPaymentHistory(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Payment ID is required');

      const tenantId = extractTenantId(req);
      const history = await paymentService.getPaymentHistory(id, tenantId);

      res.status(200).json({ success: true, data: history });
    } catch (error: any) {
      logger.error('Error getting payment history', { error: error.message, paymentId: req.params.id });
      res.status(500).json({ success: false, error: { message: 'Failed to get payment history', code: 'INTERNAL_ERROR' } });
    }
  }

  /**
   * POST /api/v1/payments/:id/refund
   * Initiate a partial or full refund for a payment
   */
  async refundPayment(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      if (!id) return validationErrorResponse(res, 'Payment ID is required');

      const tenantId = extractTenantId(req);
      const body = req.body as RefundPaymentInput;
      const changedBy = (req as any).userId || (req as any).apiKeyInfo?.name || 'api';

      const payment = await paymentService.refundPayment(id, tenantId, {
        amount: body.amount,
        reason: body.reason,
      }, changedBy);

      res.status(200).json({ success: true, data: payment });
    } catch (error: any) {
      logger.error('Error processing refund', { error: error.message, paymentId: req.params.id });

      // Map known errors to appropriate HTTP status codes
      if (error.message === 'Payment not found') {
        res.status(404).json({ success: false, error: { message: error.message, code: 'PAYMENT_NOT_FOUND' } });
      } else if (error.message.includes('Cannot refund') || error.message.includes('already been fully') || error.message.includes('exceeds refundable')) {
        res.status(400).json({ success: false, error: { message: error.message, code: 'REFUND_NOT_ALLOWED' } });
      } else if (error.message.includes('Stripe refund failed')) {
        res.status(502).json({ success: false, error: { message: error.message, code: 'STRIPE_ERROR' } });
      } else {
        res.status(500).json({ success: false, error: { message: 'Failed to process refund', code: 'INTERNAL_ERROR' } });
      }
    }
  }
}

export const paymentsController = new PaymentsController();
