/**
 * Support Controller
 * Public endpoints for order and payment status lookup (no authentication required)
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { db } from '../../../infrastructure/database/connection';

export class SupportController {
  /**
   * GET /api/v1/support/order-status/:orderId
   * Get order status without authentication (public endpoint)
   */
  async getOrderStatus(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;

      if (!orderId) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Order ID is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Get order (public information only)
      const order = await db('orders')
        .where('id', orderId)
        .orWhere('source_order_id', orderId)
        .first();

      if (!order) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Order not found',
            code: 'ORDER_NOT_FOUND',
          },
        });
        return;
      }

      // Get order status history
      const history = await db('order_status_history')
        .where('order_id', order.id)
        .orderBy('created_at', 'desc')
        .limit(10);

      // Format response (limited information for public endpoint)
      const result = {
        order_id: order.id,
        source_order_id: order.source_order_id,
        status: order.status,
        currency: order.currency,
        grand_total: parseFloat(order.grand_total),
        status_history: history.map((h: any) => ({
          status: h.status,
          changed_at: h.created_at,
        })),
        created_at: order.created_at,
        updated_at: order.updated_at,
      };

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error('Error getting order status', {
        error: error.message,
        stack: error.stack,
        orderId: req.params.orderId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get order status',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/support/payment-status/:paymentId
   * Get payment status without authentication (public endpoint)
   */
  async getPaymentStatus(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;

      if (!paymentId) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Payment ID is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      // Get payment (public information only)
      const payment = await db('payments')
        .where('id', paymentId)
        .orWhere('provider_reference', paymentId)
        .first();

      if (!payment) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Payment not found',
            code: 'PAYMENT_NOT_FOUND',
          },
        });
        return;
      }

      // Get payment status history
      const history = await db('payment_status_history')
        .where('payment_id', payment.id)
        .orderBy('created_at', 'desc')
        .limit(10);

      // Format response (limited information for public endpoint)
      const result = {
        payment_id: payment.id,
        order_id: payment.order_id,
        status: payment.status,
        amount: parseFloat(payment.amount),
        currency: payment.currency || 'EUR',
        failure_message: payment.failure_message || null,
        failure_code: payment.failure_code || null,
        status_history: history.map((h: any) => ({
          status: h.status,
          changed_at: h.created_at,
        })),
        created_at: payment.created_at,
        updated_at: payment.updated_at,
      };

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error('Error getting payment status', {
        error: error.message,
        stack: error.stack,
        paymentId: req.params.paymentId,
      });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get payment status',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }
}

export const supportController = new SupportController();

