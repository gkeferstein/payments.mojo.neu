/**
 * Me Routes
 * Self-service endpoints for external services (accounts.mojo)
 *
 * These endpoints are authenticated via SERVICE_API_KEY, not regular API keys.
 * They provide user-specific billing data for the customer portal.
 */

import { Router } from 'express';
import { meController } from './me.controller';
import { authenticateApiKeyOrService } from '../../middleware';

const router: Router = Router();

// All routes require either SERVICE_API_KEY or standard API key
router.use(authenticateApiKeyOrService);

/**
 * GET /api/v1/me/subscription
 * Get current subscription for a user
 *
 * Query params:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 */
router.get('/subscription', (req, res) => meController.getSubscription(req, res));

/**
 * GET /api/v1/me/invoices
 * Get invoices for a user
 *
 * Query params:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 */
router.get('/invoices', (req, res) => meController.getInvoices(req, res));

/**
 * GET /api/v1/me/entitlements
 * Get entitlements for a user
 *
 * Query params:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 */
router.get('/entitlements', (req, res) => meController.getEntitlements(req, res));

/**
 * GET /api/v1/me/app-entitlements
 * Get app access entitlements for a user
 * Returns which MOJO platform apps the user has access to
 *
 * Query params:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 *
 * Response:
 * - entitlements: string[] - Array of nav entitlement strings (e.g., ['pos:access', 'payments:admin'])
 * - isPlatformAdmin: boolean - Whether user is a platform admin
 */
router.get('/app-entitlements', (req, res) => meController.getAppEntitlements(req, res));

/**
 * POST /api/v1/me/billing-portal-session
 * Create a Stripe Billing Portal session
 *
 * Body:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 * - returnUrl: string (required) - URL to return to after portal
 */
router.post('/billing-portal-session', (req, res) =>
  meController.createBillingPortalSession(req, res)
);

/**
 * GET /api/v1/me/payments-status
 * Get Stripe Connect status for a user/tenant
 * Used by accounts.mojo to show payment setup status
 *
 * Query params:
 * - clerkUserId: string (required) - The Clerk user ID
 * - tenantId: string (optional) - The tenant ID (if not provided, tries to find via Clerk org)
 */
router.get('/payments-status', (req, res) => meController.getPaymentsStatus(req, res));

/**
 * GET /api/v1/me/revenue-summary
 * Get revenue summary for a tenant
 * Used by accounts.mojo to show revenue overview
 *
 * Query params:
 * - userId: string (required) - The user's ID
 * - tenantId: string (required) - The tenant ID
 */
router.get('/revenue-summary', (req, res) => meController.getRevenueSummary(req, res));

export default router;
