/**
 * Platform Configuration Service
 * Manages platform-wide configuration settings (Stripe keys, Clerk keys, etc.)
 * Allows runtime configuration changes stored in database
 * Secrets are encrypted before storage
 */

import { db } from '../database/connection';
import { logger } from '../logging/logger';
import { auditLogService } from '../audit';
import { encryptionService } from './encryption.service';

export interface PlatformConfig {
  key: string;
  value: string;
  category: 'stripe' | 'clerk' | 'database' | 'general';
  is_secret: boolean;
  required: boolean;
  label: string;
  hint?: string;
}

/**
 * Platform Configuration Service
 */
export class PlatformConfigService {
  /**
   * Get a configuration value by key
   * Returns decrypted value if it's a secret
   */
  static async getConfig(key: string): Promise<string | null> {
    try {
      // Check if table exists first
      const tableExists = await db.schema.hasTable('platform_configs');
      if (!tableExists) {
        return null;
      }

      const result = await db('platform_configs').where('key', key).first();

      if (!result) {
        return null;
      }

      // Decrypt if it's a secret
      if (result.is_secret) {
        return encryptionService.decryptIfNeeded(result.value);
      }

      return result.value;
    } catch (error: any) {
      // If table doesn't exist, return null (migration not run yet)
      if (error.message?.includes('does not exist') || error.code === '42P01') {
        return null;
      }
      logger.error('Error getting platform config', {
        key,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Get all configuration entries (values are masked for secrets)
   */
  static async getAllConfigs(): Promise<PlatformConfig[]> {
    try {
      // Check if table exists first
      const tableExists = await db.schema.hasTable('platform_configs');
      if (!tableExists) {
        logger.debug('platform_configs table does not exist yet - migration may not have been run');
        return [];
      }

      const results = await db('platform_configs').select('*').orderBy('category', 'asc').orderBy('key', 'asc');

      return results.map((result) => ({
        key: result.key,
        value: result.is_secret ? '***' : result.value, // Mask secrets
        category: result.category,
        is_secret: result.is_secret,
        required: result.required,
        label: result.label,
        hint: result.hint || undefined,
      }));
    } catch (error: any) {
      // If table doesn't exist, return empty array (migration not run yet)
      if (error.message?.includes('does not exist') || error.code === '42P01') {
        logger.debug('platform_configs table does not exist - migration may not have been run');
        return [];
      }
      logger.error('Error getting all platform configs', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Get configuration status (for display in admin UI)
   * Returns which configs are configured and which are required
   */
  static async getConfigStatus(): Promise<{
    configs: PlatformConfig[];
    summary: {
      total: number;
      configured: number;
      requiredTotal: number;
      requiredConfigured: number;
      allRequiredConfigured: boolean;
    };
  }> {
    const configs = await this.getAllConfigs();
    const configured = configs.filter((c) => c.value && c.value !== '***' && c.value.length > 0);
    const requiredConfigs = configs.filter((c) => c.required);
    const requiredConfigured = requiredConfigs.filter((c) => c.value && c.value !== '***' && c.value.length > 0);

    return {
      configs,
      summary: {
        total: configs.length,
        configured: configured.length,
        requiredTotal: requiredConfigs.length,
        requiredConfigured: requiredConfigured.length,
        allRequiredConfigured: requiredConfigured.length === requiredConfigs.length,
      },
    };
  }

  /**
   * Set a configuration value
   * Encrypts the value if it's a secret
   */
  static async setConfig(
    key: string,
    value: string,
    metadata: {
      category: 'stripe' | 'clerk' | 'database' | 'general';
      is_secret: boolean;
      required: boolean;
      label: string;
      hint?: string;
    },
    changedBy: string = 'system',
    requestId?: string
  ): Promise<PlatformConfig> {
    try {
      const existing = await db('platform_configs').where('key', key).first();

      // Encrypt value if it's a secret
      const storedValue = metadata.is_secret ? encryptionService.encryptIfNeeded(value) : value;

      const configData = {
        key,
        value: storedValue,
        category: metadata.category,
        is_secret: metadata.is_secret,
        required: metadata.required,
        label: metadata.label,
        hint: metadata.hint || null,
        updated_at: db.fn.now(),
      };

      if (existing) {
        // Update existing
        const oldValue = existing.is_secret ? '***' : existing.value;
        await db('platform_configs').where('key', key).update(configData);

        // Log to audit log
        await auditLogService.logConfigChange(
          'platform_config',
          key,
          'value',
          oldValue,
          metadata.is_secret ? '***' : value,
          changedBy,
          `Platform config ${key} updated`,
          requestId
        );
      } else {
        // Insert new
        await db('platform_configs').insert({
          ...configData,
          created_at: db.fn.now(),
        });

        // Log to audit log
        await auditLogService.logConfigChange(
          'platform_config',
          key,
          'value',
          null,
          metadata.is_secret ? '***' : value,
          changedBy,
          `Platform config ${key} created`,
          requestId
        );
      }

      // Return the config (with masked secret)
      return {
        key,
        value: metadata.is_secret ? '***' : value,
        category: metadata.category,
        is_secret: metadata.is_secret,
        required: metadata.required,
        label: metadata.label,
        hint: metadata.hint,
      };
    } catch (error: any) {
      logger.error('Error setting platform config', {
        key,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Set multiple configuration values at once
   */
  static async setConfigs(
    configs: Array<{
      key: string;
      value: string;
      metadata: {
        category: 'stripe' | 'clerk' | 'database' | 'general';
        is_secret: boolean;
        required: boolean;
        label: string;
        hint?: string;
      };
    }>,
    changedBy: string = 'system',
    requestId?: string
  ): Promise<PlatformConfig[]> {
    const results: PlatformConfig[] = [];

    for (const config of configs) {
      const result = await this.setConfig(config.key, config.value, config.metadata, changedBy, requestId);
      results.push(result);
    }

    return results;
  }

  /**
   * Delete a configuration (set to null/empty)
   */
  static async deleteConfig(key: string, changedBy: string = 'system', requestId?: string): Promise<void> {
    try {
      const existing = await db('platform_configs').where('key', key).first();

      if (existing) {
        await db('platform_configs').where('key', key).delete();

        // Log to audit log
        await auditLogService.logConfigChange(
          'platform_config',
          key,
          'value',
          existing.is_secret ? '***' : existing.value,
          null,
          changedBy,
          `Platform config ${key} deleted`,
          requestId
        );
      }
    } catch (error: any) {
      logger.error('Error deleting platform config', {
        key,
        error: error.message,
      });
      throw error;
    }
  }
}

