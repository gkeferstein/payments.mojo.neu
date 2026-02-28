/**
 * GDPR Routes (Internal API)
 * DSGVO compliance endpoints for accounts.mojo integration
 *
 * All routes require SERVICE_API_KEY authentication
 */

import { Router } from 'express';
import { authenticateServiceApiKey } from '../../middleware';
import * as gdprController from './gdpr.controller';

const router: Router = Router();

// All routes require service authentication
router.use(authenticateServiceApiKey);

// Export endpoints
router.get('/export/:customerId', gdprController.exportCustomerData);
router.get('/export-by-clerk/:clerkUserId', gdprController.exportCustomerDataByClerkUserId);

// Anonymization endpoints
router.post('/anonymize/:customerId', gdprController.anonymizeCustomer);
router.post('/anonymize-by-clerk/:clerkUserId', gdprController.anonymizeCustomerByClerkUserId);

// Data portability endpoints
router.get('/data-portability/:customerId', gdprController.exportDataPortability);
router.get(
  '/data-portability-by-clerk/:clerkUserId',
  gdprController.exportDataPortabilityByClerkUserId
);

export default router;
