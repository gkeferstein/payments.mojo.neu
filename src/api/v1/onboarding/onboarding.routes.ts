/**
 * Onboarding Routes
 * Endpoints for onboarding-specific operations
 *
 * All routes require Clerk authentication.
 */

import { Router } from 'express';
import { authenticate } from '../../middleware';
import { simulateFirstPayment } from './onboarding.controller';

const router: Router = Router();

// Simulate first payment - creates real order + payment in sandbox mode
router.post('/simulate-first-payment', authenticate, simulateFirstPayment);

export default router;
