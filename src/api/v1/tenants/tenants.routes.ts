/**
 * Tenants Routes
 * Defines routes for tenant management
 */

import { Router } from 'express';
import {
  createTenant,
  getTenant,
  getAllTenants,
  updateTenant,
  createOnboardingLink,
  getTenantStatus,
  getTenantBalance,
  getTenantChannelConfigs,
  getTenantChannelConfig,
  updateTenantChannelConfig,
  testTenantChannelConnection,
  syncWooCommerceOrders,
  getStripeDashboardLink,
} from './tenants.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// Tenant CRUD operations
router.post('/', createTenant);
router.get('/', getAllTenants);
router.get('/:id', getTenant);
router.put('/:id', updateTenant);

// Tenant onboarding
router.post('/:id/onboard', createOnboardingLink);
router.get('/:id/status', getTenantStatus);

// Tenant balance & payout preview
router.get('/:id/balance', getTenantBalance);

// Stripe Connect dashboard
router.get('/:id/stripe-connect/dashboard-link', getStripeDashboardLink);

// Tenant channel configurations
router.get('/:id/channels', getTenantChannelConfigs);
router.get('/:id/channels/:channel', getTenantChannelConfig);
router.put('/:id/channels/:channel', updateTenantChannelConfig);
router.post('/:id/channels/:channel/test', testTenantChannelConnection);
router.post('/:id/channels/woocommerce/sync', syncWooCommerceOrders);

export default router;
