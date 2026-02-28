/**
 * Email Reminder Job
 * 
 * Sends reminder emails to users who haven't completed Stripe onboarding.
 * Runs every hour and checks for users needing reminders.
 * 
 * Reminders are sent at:
 * - 1 day after email submission
 * - 2 days after email submission
 * - 4 days after email submission
 * - 7 days after email submission (last reminder)
 */

import { logger } from '../infrastructure/logging/logger';
import * as emailService from '../infrastructure/notifications/email.service';

let jobInterval: NodeJS.Timeout | null = null;
let isRunning = false;
let lastRun: Date | null = null;
let lastResult: { processed: number; sent: number; failed: number } | null = null;

// Default: Run every hour
const DEFAULT_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

/**
 * Process reminder emails
 */
async function processReminders(): Promise<{ processed: number; sent: number; failed: number }> {
  if (isRunning) {
    logger.warn('Email reminder job already running, skipping');
    return { processed: 0, sent: 0, failed: 0 };
  }

  isRunning = true;
  const startTime = Date.now();

  try {
    logger.info('Starting email reminder job');

    // Get users needing reminders
    const users = await emailService.getUsersNeedingReminders();
    
    let sent = 0;
    let failed = 0;

    for (const user of users) {
      try {
        const result = await emailService.sendReminderEmail(
          user.email,
          user.firstName,
          user.reminderType,
          user.tenantId
        );

        if (result.success) {
          await emailService.markReminderSent(user.email, user.reminderType);
          sent++;
          logger.debug('Reminder email sent', {
            email: user.email,
            reminderType: user.reminderType,
          });
        } else {
          failed++;
          logger.warn('Failed to send reminder email', {
            email: user.email,
            reminderType: user.reminderType,
            error: result.error,
          });
        }
      } catch (err: any) {
        failed++;
        logger.error('Error sending reminder email', {
          email: user.email,
          error: err.message,
        });
      }

      // Small delay between emails to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    const duration = Date.now() - startTime;
    lastRun = new Date();
    lastResult = { processed: users.length, sent, failed };

    logger.info('Email reminder job completed', {
      processed: users.length,
      sent,
      failed,
      durationMs: duration,
    });

    return { processed: users.length, sent, failed };
  } catch (error: any) {
    logger.error('Email reminder job failed', { error: error.message });
    return { processed: 0, sent: 0, failed: 0 };
  } finally {
    isRunning = false;
  }
}

/**
 * Start the email reminder job
 */
export function startEmailReminderJob(intervalMs?: number): void {
  if (jobInterval) {
    logger.warn('Email reminder job already started');
    return;
  }

  const interval = intervalMs || Number(process.env.EMAIL_REMINDER_INTERVAL_MS) || DEFAULT_INTERVAL_MS;

  logger.info('Starting email reminder job', {
    intervalMs: interval,
    intervalHours: interval / (60 * 60 * 1000),
  });

  // Run immediately on start
  processReminders().catch(err => {
    logger.error('Initial email reminder run failed', { error: err.message });
  });

  // Then run on interval
  jobInterval = setInterval(() => {
    processReminders().catch(err => {
      logger.error('Scheduled email reminder run failed', { error: err.message });
    });
  }, interval);
}

/**
 * Stop the email reminder job
 */
export function stopEmailReminderJob(): void {
  if (jobInterval) {
    clearInterval(jobInterval);
    jobInterval = null;
    logger.info('Email reminder job stopped');
  }
}

/**
 * Get job status
 */
export function getEmailReminderJobStatus(): {
  running: boolean;
  lastRun: Date | null;
  lastResult: { processed: number; sent: number; failed: number } | null;
  isActive: boolean;
} {
  return {
    running: isRunning,
    lastRun,
    lastResult,
    isActive: !!jobInterval,
  };
}

/**
 * Manually trigger reminder processing
 */
export async function triggerEmailReminders(): Promise<{ processed: number; sent: number; failed: number }> {
  return processReminders();
}
