/**
 * Payments Routes
 * Defines routes for payment endpoints
 */

import { Router } from 'express';
import { paymentsController } from './payments.controller';
import {
  authenticate,
  strictRateLimiter,
  apiRateLimiter,
  checkIdempotency,
} from '../../middleware';
import { validateBody, validateQuery, validateParams } from '../../middleware/validation.middleware';
import {
  createPaymentSchema,
  listPaymentsQuerySchema,
  paymentIdParamSchema,
  orderIdParamSchema,
  refundPaymentSchema,
} from './payments.schemas';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// GET /api/v1/payments - List all payments
router.get('/', apiRateLimiter, validateQuery(listPaymentsQuerySchema), (req, res) =>
  paymentsController.listPayments(req, res)
);

// POST /api/v1/payments - Create payment (rate limited, idempotent, validated)
router.post(
  '/',
  checkIdempotency,
  strictRateLimiter,
  validateBody(createPaymentSchema),
  (req, res) => paymentsController.createPayment(req, res)
);

// GET /api/v1/payments/order/:orderId - Get all payments for an order
// Must be registered before /:id to avoid being shadowed
router.get('/order/:orderId', apiRateLimiter, validateParams(orderIdParamSchema), (req, res) =>
  paymentsController.getPaymentsByOrderId(req, res)
);

// POST /api/v1/payments/:id/refund - Initiate refund (rate limited, idempotent, validated)
router.post(
  '/:id/refund',
  checkIdempotency,
  strictRateLimiter,
  validateParams(paymentIdParamSchema),
  validateBody(refundPaymentSchema),
  (req, res) => paymentsController.refundPayment(req, res)
);

// GET /api/v1/payments/:id/history - Get payment history
router.get('/:id/history', apiRateLimiter, validateParams(paymentIdParamSchema), (req, res) =>
  paymentsController.getPaymentHistory(req, res)
);

// GET /api/v1/payments/:id - Get payment by ID
router.get('/:id', apiRateLimiter, validateParams(paymentIdParamSchema), (req, res) =>
  paymentsController.getPaymentById(req, res)
);

export default router;
