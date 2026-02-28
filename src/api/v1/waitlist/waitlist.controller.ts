/**
 * Waitlist Controller
 * Handles HTTP requests for waitlist endpoints
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import { waitlistService } from '../../../domains/waitlist/services';

/**
 * Check if user is platform admin
 */
function checkPlatformAdmin(req: Request): boolean {
  const apiKeyInfo = (req as any).apiKeyInfo;
  const authType = (req as any).authType;
  const isPlatformAdmin = (req as any).isPlatformAdmin || false;
  
  if (authType === 'api_key' && apiKeyInfo) {
    return apiKeyInfo.role === 'platform_admin' || !apiKeyInfo.tenant_id;
  } else if (authType === 'auth_mojo' || authType === 'jwt' || authType === 'clerk') {
    return isPlatformAdmin;
  }
  
  return false;
}

export class WaitlistController {
  /**
   * POST /api/v1/waitlist
   * Join waitlist (public endpoint)
   */
  async joinWaitlist(req: Request, res: Response): Promise<void> {
    try {
      // Check if waitlist is enabled
      const waitlistEnabled = process.env.WAITLIST_ENABLED !== 'false'; // Default: true
      if (!waitlistEnabled) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Waitlist is currently disabled',
            code: 'FEATURE_DISABLED',
          },
        });
        return;
      }

      const { email, source } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          error: {
            message: 'Email is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      const result = await waitlistService.joinWaitlist({ email, source });

      res.status(200).json({
        success: true,
        data: {
          position: result.position,
        },
        message: 'Successfully added to waitlist',
      });
    } catch (error: any) {
      logger.error('Error joining waitlist', { error: error.message });
      
      if (error.code === 'VALIDATION_ERROR' || error.code === 'BUSINESS_LOGIC_ERROR') {
        res.status(400).json({
          success: false,
          error: {
            message: error.userMessage || error.message,
            code: error.code,
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to join waitlist',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/waitlist
   * Get waitlist entries (platform admin only)
   */
  async getWaitlistEntries(req: Request, res: Response): Promise<void> {
    try {
      if (!checkPlatformAdmin(req)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only platform administrators can access this endpoint',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 20;
      const invited = req.query.invited === 'true' ? true : req.query.invited === 'false' ? false : undefined;

      const result = await waitlistService.getWaitlistEntries({ page, limit, invited });

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: any) {
      logger.error('Error getting waitlist entries', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get waitlist entries',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/waitlist/stats
   * Get waitlist statistics (platform admin only)
   */
  async getWaitlistStats(req: Request, res: Response): Promise<void> {
    try {
      if (!checkPlatformAdmin(req)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only platform administrators can access this endpoint',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const stats = await waitlistService.getWaitlistStats();

      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (error: any) {
      logger.error('Error getting waitlist stats', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to get waitlist stats',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * DELETE /api/v1/waitlist/:id
   * Remove waitlist entry (platform admin only)
   */
  async removeWaitlistEntry(req: Request, res: Response): Promise<void> {
    try {
      if (!checkPlatformAdmin(req)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only platform administrators can access this endpoint',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const { id } = req.params;

      await waitlistService.removeWaitlistEntry(id);

      res.status(200).json({
        success: true,
        message: 'Waitlist entry removed successfully',
      });
    } catch (error: any) {
      logger.error('Error removing waitlist entry', { error: error.message });
      
      if (error.code === 'VALIDATION_ERROR' && error.message.includes('not found')) {
        res.status(404).json({
          success: false,
          error: {
            message: error.userMessage || error.message,
            code: error.code,
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to remove waitlist entry',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/waitlist/:id/invite
   * Mark entry as invited (platform admin only)
   */
  async inviteEntry(req: Request, res: Response): Promise<void> {
    try {
      if (!checkPlatformAdmin(req)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only platform administrators can access this endpoint',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const { id } = req.params;

      await waitlistService.inviteEntry(id);

      res.status(200).json({
        success: true,
        message: 'Waitlist entry marked as invited',
      });
    } catch (error: any) {
      logger.error('Error inviting waitlist entry', { error: error.message });
      
      if (error.code === 'VALIDATION_ERROR') {
        res.status(400).json({
          success: false,
          error: {
            message: error.userMessage || error.message,
            code: error.code,
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to invite waitlist entry',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/waitlist/invite-batch
   * Mark multiple entries as invited (platform admin only)
   */
  async inviteBatch(req: Request, res: Response): Promise<void> {
    try {
      if (!checkPlatformAdmin(req)) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only platform administrators can access this endpoint',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      const { ids } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        res.status(400).json({
          success: false,
          error: {
            message: 'IDs array is required',
            code: 'VALIDATION_ERROR',
          },
        });
        return;
      }

      await waitlistService.inviteEntries(ids);

      res.status(200).json({
        success: true,
        message: 'Waitlist entries marked as invited',
      });
    } catch (error: any) {
      logger.error('Error batch inviting waitlist entries', { error: error.message });
      
      if (error.code === 'VALIDATION_ERROR') {
        res.status(400).json({
          success: false,
          error: {
            message: error.userMessage || error.message,
            code: error.code,
          },
        });
        return;
      }

      res.status(500).json({
        success: false,
        error: {
          message: 'Failed to invite waitlist entries',
          code: 'INTERNAL_ERROR',
        },
      });
    }
  }
}

export const waitlistController = new WaitlistController();

