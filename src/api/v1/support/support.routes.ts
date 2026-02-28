/**
 * Support Routes
 * Public endpoints for order and payment status lookup (no authentication required)
 * Rate limiting applies (100 req/15min)
 */

import { Router } from 'express';
import { supportController } from './support.controller';

const router: Router = Router();

/**
 * GET /api/v1/support/order-status/:orderId
 * Get order status without authentication
 *
 * Returns:
 * - order_id
 * - source_order_id
 * - status
 * - currency
 * - grand_total
 * - status_history
 * - created_at
 * - updated_at
 */
router.get('/order-status/:orderId', (req, res) => supportController.getOrderStatus(req, res));

/**
 * GET /api/v1/support/payment-status/:paymentId
 * Get payment status without authentication
 *
 * Returns:
 * - payment_id
 * - order_id
 * - status
 * - amount
 * - currency
 * - failure_message (if failed)
 * - failure_code (if failed)
 * - status_history
 * - created_at
 * - updated_at
 */
router.get('/payment-status/:paymentId', (req, res) => supportController.getPaymentStatus(req, res));

export default router;




