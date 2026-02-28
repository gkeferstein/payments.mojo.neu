/**
 * Webhooks Routes
 * Defines routes for webhook endpoints
 *
 * Note: Webhook endpoints should NOT require authentication
 * They use signature validation instead
 * Exception: /simulate endpoint requires Clerk authentication (only in SANDBOX_MODE)
 */

import { Router } from 'express';
import { handleStripeWebhook } from './stripe.webhook';
import { handleWooCommerceWebhook } from './woocommerce.webhook';
import { webhookSimulatorController } from './webhook-simulator.controller';
import { authenticate } from '../../middleware';
import { optionalAuth } from '../../middleware';

const router: Router = Router();

// Stripe webhook - requires raw body for signature verification
router.post('/stripe', handleStripeWebhook);

// WooCommerce webhook - requires tenant ID from header
router.post('/woocommerce', optionalAuth, handleWooCommerceWebhook);

// BTCPay webhook - disabled until paymentProviders feature flag is enabled
// router.post('/btcpay', handleBtcPayWebhook);

// Webhook simulator - only available in SANDBOX_MODE, requires Clerk authentication
router.post('/simulate', authenticate, (req, res) => {
  webhookSimulatorController.simulateWebhook(req, res);
});

// Health check for webhooks
router.get('/', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Webhook endpoints are ready',
  });
});

export default router;
