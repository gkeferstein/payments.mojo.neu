/**
 * Billing Routes
 * Unified Billing API endpoints for auth.mojo integration
 * 
 * These endpoints implement the standardized billing API that auth.mojo
 * uses to aggregate billing data across all MOJO services.
 * 
 * API Specification:
 * - GET /billing/subscriptions - List user/org subscriptions
 * - POST /billing/subscriptions/:id/cancel - Cancel subscription
 * - POST /billing/subscriptions/:id/resume - Resume subscription
 * - GET /billing/invoices - List user/org invoices
 * - GET /billing/invoices/:id/pdf - Download invoice PDF
 * - GET /billing/info - Service billing information
 */

import { Router } from 'express';
import { billingController } from './billing.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// Service info is public (for health checks)
router.get('/info', billingController.getServiceInfo.bind(billingController));

// All other routes require authentication
router.use(authenticate);

// Subscriptions
router.get('/subscriptions', billingController.listSubscriptions.bind(billingController));
router.post('/subscriptions/:id/cancel', billingController.cancelSubscription.bind(billingController));
router.post('/subscriptions/:id/resume', billingController.resumeSubscription.bind(billingController));

// Invoices
router.get('/invoices', billingController.listInvoices.bind(billingController));
router.get('/invoices/:id/pdf', billingController.downloadInvoicePdf.bind(billingController));

export default router;

