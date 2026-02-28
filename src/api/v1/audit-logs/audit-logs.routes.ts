/**
 * Audit Logs Routes
 * Platform admin only - query audit trail for compliance and debugging
 */

import { Router } from 'express';
import { requirePlatformAdmin, apiRateLimiter } from '../../middleware';
import { getAuditLogs } from './audit-logs.controller';

const router: Router = Router();

// All audit log routes require platform admin authentication
router.use(requirePlatformAdmin);

// GET /api/v1/audit-logs - Query audit logs with filters
router.get('/', apiRateLimiter, getAuditLogs);

export default router;
