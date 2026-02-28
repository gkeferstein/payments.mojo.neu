/**
 * Waitlist Routes
 * Defines routes for waitlist endpoints
 */

import { Router, Request, Response } from 'express';
import { waitlistController } from './waitlist.controller';
import { authenticate } from '../../middleware';

const router: Router = Router();

// POST /api/v1/waitlist - Join waitlist (public, no auth required)
router.post('/', (req: Request, res: Response) => waitlistController.joinWaitlist(req, res));

// All other routes require authentication
router.use(authenticate);

// GET /api/v1/waitlist - Get waitlist entries (platform admin only)
router.get('/', (req: Request, res: Response) => waitlistController.getWaitlistEntries(req, res));

// GET /api/v1/waitlist/stats - Get waitlist statistics (platform admin only)
router.get('/stats', (req: Request, res: Response) => waitlistController.getWaitlistStats(req, res));

// POST /api/v1/waitlist/invite-batch - Mark multiple entries as invited (platform admin only)
// MUST come before /:id routes to avoid route conflicts
router.post('/invite-batch', (req: Request, res: Response) => waitlistController.inviteBatch(req, res));

// DELETE /api/v1/waitlist/:id - Remove waitlist entry (platform admin only)
router.delete('/:id', (req: Request, res: Response) => waitlistController.removeWaitlistEntry(req, res));

// POST /api/v1/waitlist/:id/invite - Mark entry as invited (platform admin only)
router.post('/:id/invite', (req: Request, res: Response) => waitlistController.inviteEntry(req, res));

export default router;

