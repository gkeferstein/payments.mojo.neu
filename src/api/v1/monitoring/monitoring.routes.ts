/**
 * Monitoring Routes
 * Routes for monitoring and performance metrics
 */

import { Router } from 'express';
import { monitoringController } from './monitoring.controller';
import { requirePlatformAdmin } from '../../../api/middleware';

const router: Router = Router();

// All monitoring endpoints require platform admin access
router.use(requirePlatformAdmin);

// Performance metrics
router.get('/performance', (req, res) => monitoringController.getPerformanceMetrics(req, res));

// Database queries
router.get('/queries', (req, res) => monitoringController.getRecentQueries(req, res));
router.get('/slow-queries', (req, res) => monitoringController.getSlowQueries(req, res));

// Reset metrics (admin only)
router.post('/reset', (req, res) => monitoringController.resetMetrics(req, res));

// Sentry monitoring (platform admin only)
router.get('/sentry', (req, res) => monitoringController.getSentryStatus(req, res));

// Resend monitoring (platform admin only)
router.get('/resend', (req, res) => monitoringController.getResendStatus(req, res));

export default router;

