/**
 * Tax Settings Routes
 * Defines routes for tax settings management
 */

import { Router } from 'express';
import { taxSettingsController } from './tax-settings.controller';
import { authenticate } from '../../middleware';
import { apiRateLimiter } from '../../middleware/rate-limit.middleware';

const router: Router = Router();

// All routes require authentication
router.use(authenticate);
router.use(apiRateLimiter);

// GET /api/v1/tax-settings - Get tax settings for current tenant
router.get('/', (req, res) => taxSettingsController.getTaxSettings(req, res));

// PUT /api/v1/tax-settings - Update tax settings for current tenant
router.put('/', (req, res) => taxSettingsController.updateTaxSettings(req, res));

export default router;

