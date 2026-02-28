/**
 * Email Routes
 * 
 * All routes for email management and sending
 */

import { Router } from 'express';
import * as emailController from './email.controller';

const router: Router = Router();

// Status & Stats
router.get('/status', emailController.getEmailStatus);
router.get('/stats', emailController.getEmailStats);

// Send emails
router.post('/test', emailController.sendTestEmail);
router.post('/send/welcome', emailController.sendWelcomeEmail);
router.post('/stripe-complete', emailController.markStripeComplete);

// Cron job endpoint (should be protected in production)
router.post('/process-reminders', emailController.processReminders);

export default router;
