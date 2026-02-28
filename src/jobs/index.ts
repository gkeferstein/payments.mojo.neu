/**
 * Jobs - Scheduled Tasks
 * Central registry for all background jobs
 */

import { logger } from '../infrastructure/logging/logger';
import {
  startWooCommerceSyncJob,
  stopWooCommerceSyncJob,
  getWooCommerceSyncJobStatus,
} from './woocommerce-sync.job';
import {
  startEmailReminderJob,
  stopEmailReminderJob,
  getEmailReminderJobStatus,
} from './email-reminder.job';

/**
 * Start all scheduled jobs
 */
export function startAllJobs(): void {
  logger.info('Starting scheduled jobs...');

  // WooCommerce Sync Job (every 15 minutes by default)
  if (process.env.WOOCOMMERCE_SYNC_ENABLED !== 'false') {
    startWooCommerceSyncJob();
  } else {
    logger.info('WooCommerce sync job disabled via WOOCOMMERCE_SYNC_ENABLED=false');
  }

  // Email Reminder Job (every hour by default)
  if (process.env.EMAIL_REMINDER_ENABLED !== 'false') {
    startEmailReminderJob();
  } else {
    logger.info('Email reminder job disabled via EMAIL_REMINDER_ENABLED=false');
  }

  logger.info('All scheduled jobs started');
}

/**
 * Stop all scheduled jobs
 */
export function stopAllJobs(): void {
  logger.info('Stopping scheduled jobs...');
  stopWooCommerceSyncJob();
  stopEmailReminderJob();
  logger.info('All scheduled jobs stopped');
}

/**
 * Get status of all jobs
 */
export function getJobsStatus(): Record<string, any> {
  return {
    woocommerceSync: getWooCommerceSyncJobStatus(),
    emailReminder: getEmailReminderJobStatus(),
  };
}

export {
  startWooCommerceSyncJob,
  stopWooCommerceSyncJob,
  getWooCommerceSyncJobStatus,
} from './woocommerce-sync.job';

export {
  startEmailReminderJob,
  stopEmailReminderJob,
  getEmailReminderJobStatus,
  triggerEmailReminders,
} from './email-reminder.job';