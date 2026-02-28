/**
 * Channels Routes
 * Defines routes for channel-specific endpoints
 */

import { Router } from 'express';
import { channelsController } from './channels.controller';
import {
  authenticate,
  strictRateLimiter,
  apiRateLimiter,
  checkIdempotency,
} from '../../middleware';

const router: Router = Router();

// All routes require authentication (Clerk JWT)
router.use(authenticate);

// POST /api/v1/channels/:channel/checkout - Create checkout for channel
router.post('/:channel/checkout', checkIdempotency, strictRateLimiter, (req, res) =>
  channelsController.createCheckout(req, res)
);

// GET /api/v1/channels/:channel/checkout/:checkoutId/status - Get checkout status
router.get('/:channel/checkout/:checkoutId/status', apiRateLimiter, (req, res) =>
  channelsController.getCheckoutStatus(req, res)
);

export default router;
