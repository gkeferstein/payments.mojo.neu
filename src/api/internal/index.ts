/**
 * Internal API Routes
 * Service-to-service endpoints for accounts.mojo and other MOJO services
 *
 * All routes require SERVICE_API_KEY authentication
 */

import { Router } from 'express';
import gdprRoutes from './gdpr/gdpr.routes';

const router: Router = Router();

// GDPR endpoints
router.use('/gdpr', gdprRoutes);

export default router;
