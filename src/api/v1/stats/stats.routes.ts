/**
 * Stats Routes
 * Defines routes for statistics and analytics endpoints
 */

import { Router } from 'express';
import { statsController } from './stats.controller';
import { authenticate, apiRateLimiter } from '../../middleware';

const router: Router = Router();

// All routes require authentication (supports both Clerk JWT and API keys)
router.use(authenticate);

// GET /api/v1/stats/payments - Get payment statistics
router.get('/payments', apiRateLimiter, (req, res) => statsController.getPaymentStats(req, res));

// GET /api/v1/stats/orders - Get order statistics
router.get('/orders', apiRateLimiter, (req, res) => statsController.getOrderStats(req, res));

// GET /api/v1/stats/overview - Get combined overview stats
router.get('/overview', apiRateLimiter, (req, res) => statsController.getOverviewStats(req, res));

// GET /api/v1/stats/invoices - Get invoice statistics for funnel diagram
router.get('/invoices', apiRateLimiter, (req, res) => statsController.getInvoiceStats(req, res));

// GET /api/v1/stats/dashboard - Get dashboard statistics (optimized)
router.get('/dashboard', apiRateLimiter, (req, res) => statsController.getDashboardStats(req, res));

// GET /api/v1/stats/dashboard-complete - Get all dashboard data in one request (stats, tenant, balance)
// PERFORMANCE: Reduces 3 requests to 1, ~60-70% faster
router.get('/dashboard-complete', apiRateLimiter, (req, res) => statsController.getDashboardComplete(req, res));

export default router;
