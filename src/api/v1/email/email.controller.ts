/**
 * Email Controller
 * 
 * API Endpoints für E-Mail-Service:
 * - GET /api/v1/email/status - Connection Status
 * - POST /api/v1/email/test - Test E-Mail senden
 * - GET /api/v1/email/stats - Statistiken
 * - POST /api/v1/email/send/welcome - Welcome E-Mail senden
 */

import { Request, Response } from 'express';
import { logger } from '../../../infrastructure/logging/logger';
import * as emailService from '../../../infrastructure/notifications/email.service';

/**
 * Get Resend connection status
 * GET /api/v1/email/status
 */
export async function getEmailStatus(_req: Request, res: Response): Promise<void> {
  try {
    const status = await emailService.getConnectionStatus();
    
    res.status(200).json({
      success: true,
      data: status,
    });
  } catch (error: any) {
    logger.error('Error getting email status', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to get email status',
      },
    });
  }
}

/**
 * Send test email
 * POST /api/v1/email/test
 */
export async function sendTestEmail(req: Request, res: Response): Promise<void> {
  try {
    const { email } = req.body;
    
    if (!email) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email address is required',
        },
      });
      return;
    }

    const result = await emailService.sendTestEmail(email);
    
    if (result.success) {
      res.status(200).json({
        success: true,
        data: {
          message: 'Test email sent successfully',
          email,
        },
      });
    } else {
      res.status(500).json({
        success: false,
        error: {
          code: 'EMAIL_SEND_FAILED',
          message: result.error || 'Failed to send test email',
        },
      });
    }
  } catch (error: any) {
    logger.error('Error sending test email', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to send test email',
      },
    });
  }
}

/**
 * Get email statistics
 * GET /api/v1/email/stats
 */
export async function getEmailStats(_req: Request, res: Response): Promise<void> {
  try {
    const stats = await emailService.getEmailStats();
    
    res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    logger.error('Error getting email stats', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to get email stats',
      },
    });
  }
}

/**
 * Send welcome email (called from onboarding)
 * POST /api/v1/email/send/welcome
 * 
 * Designed to never fail - onboarding must continue even without email
 */
export async function sendWelcomeEmail(req: Request, res: Response): Promise<void> {
  const { email, firstName, lastName, tenantId } = req.body;
  
  if (!email || !firstName) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Email and firstName are required',
      },
    });
    return;
  }

  // Try to register for tracking (non-blocking)
  try {
    await emailService.registerOnboardingEmail(email, firstName, lastName, tenantId);
  } catch (err: any) {
    logger.warn('Onboarding registration failed (non-critical)', { email, error: err.message });
  }

  // Try to send email (non-blocking)
  let emailResult: { success: boolean; error?: string } = { success: false, error: 'Not attempted' };
  try {
    emailResult = await emailService.sendWelcomeEmail(email, firstName, tenantId);
  } catch (err: any) {
    logger.warn('Welcome email failed (non-critical)', { email, error: err.message });
  }

  // Always return success - don't block onboarding
  res.status(200).json({
    success: true,
    data: {
      message: emailResult.success ? 'Welcome email sent' : 'Registration processed',
      email,
      emailSent: emailResult.success,
    },
  });
}

/**
 * Mark Stripe as complete and send email
 * POST /api/v1/email/stripe-complete
 */
export async function markStripeComplete(req: Request, res: Response): Promise<void> {
  try {
    const { tenantId, email, firstName, businessName } = req.body;
    
    if (!tenantId || !email || !firstName || !businessName) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'tenantId, email, firstName, and businessName are required',
        },
      });
      return;
    }

    await emailService.markStripeOnboardingComplete(tenantId, email, firstName, businessName);
    
    res.status(200).json({
      success: true,
      data: {
        message: 'Stripe completion marked and email sent',
      },
    });
  } catch (error: any) {
    logger.error('Error marking Stripe complete', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to mark Stripe complete',
      },
    });
  }
}

/**
 * Process reminder emails (called by cron job)
 * POST /api/v1/email/process-reminders
 */
export async function processReminders(_req: Request, res: Response): Promise<void> {
  try {
    const users = await emailService.getUsersNeedingReminders();
    
    let sent = 0;
    let failed = 0;
    
    for (const user of users) {
      const result = await emailService.sendReminderEmail(
        user.email,
        user.firstName,
        user.reminderType,
        user.tenantId
      );
      
      if (result.success) {
        await emailService.markReminderSent(user.email, user.reminderType);
        sent++;
      } else {
        failed++;
      }
    }
    
    logger.info('Reminder emails processed', { total: users.length, sent, failed });
    
    res.status(200).json({
      success: true,
      data: {
        processed: users.length,
        sent,
        failed,
      },
    });
  } catch (error: any) {
    logger.error('Error processing reminders', { error: error.message });
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to process reminders',
      },
    });
  }
}
