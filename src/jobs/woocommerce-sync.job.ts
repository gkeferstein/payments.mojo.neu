/**
 * WooCommerce Sync Job
 * Automatically syncs orders from WooCommerce for all tenants
 * Runs every 15 minutes by default (configurable via WOOCOMMERCE_SYNC_INTERVAL)
 */

import cron from 'node-cron';
import { logger } from '../infrastructure/logging/logger';
import { woocommerceSyncService } from '../domains/woocommerce/services/woocommerce-sync.service';
import { tenantService } from '../domains/tenant/services';
import { tenantChannelConfigService } from '../domains/tenant/services/tenant-channel-config.service';

// Default: Every 15 minutes
const DEFAULT_CRON_EXPRESSION = '*/15 * * * *';

let isRunning = false;
let scheduledTask: ReturnType<typeof cron.schedule> | null = null;

/**
 * Run sync for a single tenant
 */
async function syncTenant(tenantId: string, tenantName: string): Promise<{
  success: boolean;
  imported: number;
  updated: number;
  errors: number;
}> {
  try {
    const result = await woocommerceSyncService.syncOrders(tenantId);
    return {
      success: true,
      imported: result.imported,
      updated: result.updated,
      errors: result.errors,
    };
  } catch (error: any) {
    logger.error('WooCommerce sync failed for tenant', {
      tenantId,
      tenantName,
      error: error.message,
    });
    return {
      success: false,
      imported: 0,
      updated: 0,
      errors: 1,
    };
  }
}

/**
 * Run sync for all tenants with WooCommerce configured
 */
export async function runWooCommerceSyncJob(): Promise<void> {
  if (isRunning) {
    logger.warn('WooCommerce sync job already running, skipping');
    return;
  }

  isRunning = true;
  const startTime = Date.now();

  try {
    logger.info('Starting WooCommerce sync job');

    // Get all tenants
    const tenants = await tenantService.getAllTenants();
    
    let totalImported = 0;
    let totalUpdated = 0;
    let totalErrors = 0;
    let tenantsProcessed = 0;

    for (const tenant of tenants) {
      try {
        // Check if tenant has WooCommerce configured and enabled
        const config = await tenantChannelConfigService.getChannelConfig(tenant.id, 'woocommerce');
        
        if (!config) {
          continue; // No WooCommerce config for this tenant
        }

        if (!config.enabled) {
          continue; // WooCommerce is disabled for this tenant
        }

        if (!config.base_url) {
          continue; // No base URL configured
        }

        // Check if API credentials exist
        const apiKey = await tenantChannelConfigService.getDecryptedConsumerKey(tenant.id, 'woocommerce');
        const apiSecret = await tenantChannelConfigService.getDecryptedConsumerSecret(tenant.id, 'woocommerce');

        if (!apiKey || !apiSecret) {
          continue; // Missing credentials
        }

        logger.info('Syncing WooCommerce for tenant', {
          tenantId: tenant.id,
          tenantName: tenant.name,
        });

        const result = await syncTenant(tenant.id, tenant.name);
        
        totalImported += result.imported;
        totalUpdated += result.updated;
        totalErrors += result.errors;
        tenantsProcessed++;

        if (result.success) {
          logger.info('WooCommerce sync completed for tenant', {
            tenantId: tenant.id,
            tenantName: tenant.name,
            imported: result.imported,
            updated: result.updated,
            errors: result.errors,
          });
        }
      } catch (tenantError: any) {
        logger.error('Error processing tenant in WooCommerce sync', {
          tenantId: tenant.id,
          error: tenantError.message,
        });
        totalErrors++;
      }
    }

    const duration = Date.now() - startTime;
    logger.info('WooCommerce sync job completed', {
      duration: `${duration}ms`,
      tenantsProcessed,
      totalImported,
      totalUpdated,
      totalErrors,
    });
  } catch (error: any) {
    logger.error('WooCommerce sync job failed', {
      error: error.message,
      stack: error.stack,
    });
  } finally {
    isRunning = false;
  }
}

/**
 * Start the scheduled WooCommerce sync job
 */
export function startWooCommerceSyncJob(): void {
  const cronExpression = process.env.WOOCOMMERCE_SYNC_INTERVAL || DEFAULT_CRON_EXPRESSION;
  
  if (!cron.validate(cronExpression)) {
    logger.error('Invalid WOOCOMMERCE_SYNC_INTERVAL cron expression', { cronExpression });
    return;
  }

  scheduledTask = cron.schedule(cronExpression, runWooCommerceSyncJob, {
    timezone: 'Europe/Berlin',
  });

  logger.info('WooCommerce sync job scheduled', {
    cronExpression,
    timezone: 'Europe/Berlin',
  });
}

/**
 * Stop the scheduled WooCommerce sync job
 */
export function stopWooCommerceSyncJob(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.info('WooCommerce sync job stopped');
  }
}

/**
 * Get the status of the WooCommerce sync job
 */
export function getWooCommerceSyncJobStatus(): {
  isRunning: boolean;
  isScheduled: boolean;
  cronExpression: string;
} {
  return {
    isRunning,
    isScheduled: scheduledTask !== null,
    cronExpression: process.env.WOOCOMMERCE_SYNC_INTERVAL || DEFAULT_CRON_EXPRESSION,
  };
}

