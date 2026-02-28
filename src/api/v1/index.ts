/**
 * API v1 Router
 * Main router for all v1 API endpoints
 */

import { Router } from 'express';
import authRoutes from './auth/auth.routes';
import ordersRoutes from './orders/orders.routes';
import paymentsRoutes from './payments/payments.routes';
import invoicesRoutes from './invoices/invoices.routes';
import invoiceTemplatesRoutes from './invoice-templates/invoice-templates.routes';
import webhooksRoutes from './webhooks/webhooks.routes';
import providersRoutes from './providers/providers.routes';
import productsRoutes from './products/products.routes';
import terminalRoutes from './terminal/terminal.routes';
import settingsRoutes from './settings/settings.routes';
import apiKeysRoutes from './api-keys/api-keys.routes';
import tenantsRoutes from './tenants/tenants.routes';
import customersRoutes from './customers/customers.routes';
import meRoutes from './me/me.routes';
import statsRoutes from './stats/stats.routes';
import { statementsRoutes } from './statements/statements.routes';
import { platformController } from './platform/platform.controller';
import monitoringRoutes from './monitoring/monitoring.routes';
import taxSettingsRoutes from './tax-settings/tax-settings.routes';
import waitlistRoutes from './waitlist/waitlist.routes';
import billingRoutes from './billing/billing.routes';
import swaggerRoutes from './swagger/swagger.routes';
import emailRoutes from './email/email.routes';
import onboardingRoutes from './onboarding/onboarding.routes';
import auditLogRoutes from './audit-logs/audit-logs.routes';
import checkoutRoutes from './checkout/checkout.routes';
// Help-System wurde nach help.mojo extrahiert (siehe HELP_MOJO_EXTRACTION.md)
// import channelsRoutes from './channels/channels.routes';

const router: Router = Router();

// NOTE: /me/app-entitlements is handled by me.routes.ts with authentication
// The public endpoint below is deprecated and should not be used
// All entitlement checks should go through /me/app-entitlements with proper authentication

// AUTHENTICATED ROUTES
router.use('/auth', authRoutes);
router.use('/orders', ordersRoutes);
router.use('/payments', paymentsRoutes);
router.use('/invoices', invoicesRoutes);
router.use('/invoice-templates', invoiceTemplatesRoutes);
router.use('/webhooks', webhooksRoutes);
router.use('/providers', providersRoutes);
router.use('/terminal', terminalRoutes);
router.use('/settings', settingsRoutes);
router.use('/api-keys', apiKeysRoutes);
router.use('/tenants', tenantsRoutes);
router.use('/customers', customersRoutes);
router.use('/products', productsRoutes);
router.use('/me', meRoutes);
router.use('/stats', statsRoutes);
router.use('/statements', statementsRoutes);
router.use('/platform', platformController);
router.use('/monitoring', monitoringRoutes);
router.use('/tax-settings', taxSettingsRoutes);
router.use('/waitlist', waitlistRoutes);
router.use('/billing', billingRoutes);
router.use('/email', emailRoutes);
router.use('/onboarding', onboardingRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/', swaggerRoutes); // Swagger/OpenAPI docs at /api-docs
// Help-System wurde nach help.mojo extrahiert
// router.use('/channels', channelsRoutes);

// API v1 health check
router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    version: 'v1',
    timestamp: new Date().toISOString(),
  });
});

export default router;
