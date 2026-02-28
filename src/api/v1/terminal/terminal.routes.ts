/**
 * Terminal Routes
 * API routes for Stripe Terminal endpoints
 *
 * Supports:
 * - Physical card readers (Stripe Terminal hardware)
 * - Tap-to-Pay on iPhone/Android (mobile card payments via NFC)
 * - Stripe Connect for multi-tenant payments
 */

import { Router } from 'express';
import { terminalController } from './terminal.controller';
import { authenticate } from '../../middleware';
import { checkIdempotency } from '../../middleware';

const router: Router = Router();

/**
 * POST /api/v1/terminal/connection-token
 * Generate connection token for Terminal SDK
 *
 * Required for initializing Stripe Terminal SDK on mobile devices
 * or connecting to physical card readers.
 *
 * Requires: Authentication (Clerk JWT or API Key)
 */
router.post(
  '/connection-token',
  authenticate,
  terminalController.createConnectionToken.bind(terminalController)
);

/**
 * POST /api/v1/terminal/payment-intent
 * Create Payment Intent for Terminal payment with Stripe Connect
 *
 * Creates a PaymentIntent configured for:
 * - Terminal card present payments (card_present)
 * - Stripe Connect destination charge (funds to connected account)
 * - Platform fee deduction
 *
 * Requires: Authentication (Clerk JWT or API Key with tenant context)
 * Recommended: Idempotency-Key header
 */
router.post(
  '/payment-intent',
  authenticate,
  checkIdempotency,
  terminalController.createTerminalPaymentIntent.bind(terminalController)
);

/**
 * GET /api/v1/terminal/payment/:paymentId/status
 * Get status of terminal payment
 *
 * Returns current payment status including Stripe Connect info
 * (application fee, net amount to tenant).
 *
 * Requires: Authentication (Clerk JWT or API Key)
 */
router.get(
  '/payment/:paymentId/status',
  authenticate,
  terminalController.getTerminalPaymentStatus.bind(terminalController)
);

/**
 * POST /api/v1/terminal/payment/:paymentId/capture
 * Capture an authorized Terminal payment
 *
 * Terminal payments are created with manual capture.
 * This endpoint captures the payment after successful card collection.
 *
 * Requires: Authentication (Clerk JWT or API Key)
 */
router.post(
  '/payment/:paymentId/capture',
  authenticate,
  terminalController.captureTerminalPayment.bind(terminalController)
);

/**
 * POST /api/v1/terminal/payment/:paymentId/cancel
 * Cancel an uncaptured Terminal payment
 *
 * Cancels a payment that was authorized but not yet captured.
 * Use this if the customer cancels or the payment is abandoned.
 *
 * Requires: Authentication (Clerk JWT or API Key)
 */
router.post(
  '/payment/:paymentId/cancel',
  authenticate,
  terminalController.cancelTerminalPayment.bind(terminalController)
);

export default router;
