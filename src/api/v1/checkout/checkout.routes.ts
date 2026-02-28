/**
 * Checkout Routes
 * Public-facing checkout endpoints for payment processing.
 */

import { Router } from 'express';
import { createCheckout, getCheckoutStatus } from './checkout.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// Checkout requires authentication (API key or JWT)
router.use(authenticate);

// Create a new checkout session
router.post('/', createCheckout);

// Get checkout status
router.get('/:id/status', getCheckoutStatus);

export default router;
