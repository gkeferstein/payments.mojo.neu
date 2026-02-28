/**
 * Tenant Channel Config Service
 * Manages channel configurations per tenant (multi-tenancy support)
 * Each tenant can have their own WooCommerce, POS, etc. credentials
 * 
 * Also handles automatic tenant status transitions:
 * - When first channel is connected → tenant transitions to ONBOARDING
 */

import { db } from '../../../infrastructure/database';
import { logger } from '../../../infrastructure/logging/logger';
import { encryptionService } from '../../../infrastructure/config/encryption.service';
// Note: Import tenantService dynamically to avoid circular dependency
// import { tenantService } from './tenant.service';

export interface TenantChannelConfig {
  tenant_id: string;
  channel: string;
  enabled: boolean;
  consumer_key?: string; // ✅ DB hat consumer_key, nicht consumer_key
  consumer_secret?: string; // ✅ DB hat consumer_secret, nicht consumer_secret
  api_url?: string;
  base_url?: string;
  callback_url?: string;
  webhook_url?: string;
  shadow_mode?: boolean;
  auto_sync?: boolean;
  sync_interval_minutes?: number;
  last_sync_at?: Date; // ✅ DB hat last_sync_at, nicht last_sync_at
  last_sync_status?: string; // ✅ DB hat last_sync_status, nicht last_sync_status
  last_sync_error?: string; // ✅ DB hat last_sync_error, nicht last_sync_error
  sync_stats?: Record<string, any>;
  metadata?: Record<string, any>;
  config?: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

export interface TenantChannelConfigInput {
  enabled?: boolean;
  consumer_key?: string;
  consumer_secret?: string;
  base_url?: string;
  callback_url?: string;
  webhook_url?: string;
  config?: Record<string, any>;
}

class TenantChannelConfigService {
  private readonly tableName = 'tenant_channel_configs';

  /**
   * Get channel config for a tenant
   * Returns masked secrets for security
   */
  async getChannelConfig(tenantId: string, channel: string): Promise<TenantChannelConfig | null> {
    try {
      const result = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .first();

      if (!result) {
        return null;
      }

      return {
        tenant_id: result.tenant_id,
        channel: result.channel,
        enabled: result.enabled,
        // Mask secrets
        consumer_key: result.consumer_key ? '***' : undefined,
        consumer_secret: result.consumer_secret ? '***' : undefined,
        // ✅ DB hat KEINE webhook_secret Spalte
        base_url: result.base_url,
        callback_url: result.callback_url,
        webhook_url: result.webhook_url,
        config: typeof result.config === 'string' ? JSON.parse(result.config) : result.config || {},
        last_sync_at: result.last_sync_at,
        last_sync_status: result.last_sync_status,
        last_sync_error: result.last_sync_error,
        created_at: result.created_at,
        updated_at: result.updated_at,
      };
    } catch (error) {
      logger.error('Error getting tenant channel config', {
        tenantId,
        channel,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Get all channel configs for a tenant
   */
  async getAllChannelConfigs(tenantId: string): Promise<TenantChannelConfig[]> {
    try {
      const results = await db(this.tableName)
        .where({ tenant_id: tenantId });

      return results.map(result => ({
        tenant_id: result.tenant_id,
        channel: result.channel,
        enabled: result.enabled,
        consumer_key: result.consumer_key ? '***' : undefined,
        consumer_secret: result.consumer_secret ? '***' : undefined,
        // ✅ DB hat KEINE webhook_secret Spalte
        base_url: result.base_url,
        callback_url: result.callback_url,
        webhook_url: result.webhook_url,
        config: typeof result.config === 'string' ? JSON.parse(result.config) : result.config || {},
        last_sync_at: result.last_sync_at,
        last_sync_status: result.last_sync_status,
        last_sync_error: result.last_sync_error,
        created_at: result.created_at,
        updated_at: result.updated_at,
      }));
    } catch (error) {
      logger.error('Error getting all tenant channel configs', {
        tenantId,
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  /**
   * Create or update channel config for a tenant
   */
  async upsertChannelConfig(
    tenantId: string,
    channel: string,
    input: TenantChannelConfigInput
  ): Promise<TenantChannelConfig> {
    const channelLower = channel.toLowerCase();
    try {
      // Build update object
      const updateData: Record<string, any> = {
        updated_at: new Date(),
      };

      if (input.enabled !== undefined) {
        updateData.enabled = input.enabled;
      }
      if (input.base_url !== undefined) {
        updateData.base_url = input.base_url;
      }
      if (input.callback_url !== undefined) {
        updateData.callback_url = input.callback_url;
      }
      if (input.webhook_url !== undefined) {
        updateData.webhook_url = input.webhook_url;
      }
      if (input.config !== undefined) {
        updateData.config = JSON.stringify(input.config);
      }

      // Encrypt secrets if provided (ignore masked values "***")
      if (input.consumer_key !== undefined && input.consumer_key !== '' && input.consumer_key !== '***') {
        updateData.consumer_key = encryptionService.encrypt(input.consumer_key);
      }
      if (input.consumer_secret !== undefined && input.consumer_secret !== '' && input.consumer_secret !== '***') {
        updateData.consumer_secret = encryptionService.encrypt(input.consumer_secret);
      }

      // Check if exists
      const existing = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channelLower })
        .first();

      if (existing) {
        // Update
        await db(this.tableName)
          .where({ tenant_id: tenantId, channel: channelLower })
          .update(updateData);
      } else {
        // Insert
        await db(this.tableName).insert({
          tenant_id: tenantId,
          channel: channelLower,
          enabled: input.enabled ?? true,
          consumer_key: updateData.consumer_key || null,
          consumer_secret: updateData.consumer_secret || null,
          base_url: input.base_url,
          callback_url: input.callback_url,
          webhook_url: input.webhook_url,
          config: input.config ? JSON.stringify(input.config) : '{}',
          created_at: new Date(),
          updated_at: new Date(),
        });
      }

      logger.info('Tenant channel config upserted', {
        tenantId,
        channel: channelLower,
      });

      // If channel is enabled, transition tenant to ONBOARDING if still PENDING
      // Use dynamic import to avoid circular dependency
      if (input.enabled !== false) {
        try {
          const { tenantService } = await import('./tenant.service');
          await tenantService.transitionToOnboarding(tenantId);
        } catch (transitionError) {
          // Log but don't fail - status transition is not critical for channel setup
          logger.warn('Failed to transition tenant to ONBOARDING', {
            tenantId,
            channel: channelLower,
            error: transitionError instanceof Error ? transitionError.message : String(transitionError),
          });
        }
      }

      // Return the updated config
      return (await this.getChannelConfig(tenantId, channelLower))!;
    } catch (error) {
      logger.error('Error upserting tenant channel config', {
        tenantId,
        channel: channelLower,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Update test status for a channel
   */
  async updateTestStatus(
    tenantId: string,
    channel: string,
    status: 'success' | 'failed' | 'pending',
    message?: string
  ): Promise<void> {
    try {
      await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .update({
          last_sync_at: new Date(),
          last_sync_status: status,
          last_sync_error: message || null,
          updated_at: new Date(),
        });
    } catch (error) {
      logger.error('Error updating tenant channel test status', {
        tenantId,
        channel,
        status,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  /**
   * Get decrypted API key for a tenant channel (internal use only)
   */
  async getDecryptedConsumerKey(tenantId: string, channel: string): Promise<string | null> {
    try {
      const result = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .select('consumer_key')
        .first();

      if (!result?.consumer_key) {
        return null;
      }

      return encryptionService.decrypt(result.consumer_key);
    } catch (error) {
      logger.error('Error getting decrypted API key', {
        tenantId,
        channel,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Get decrypted webhook secret for a tenant channel (internal use only)
   * Used for verifying incoming webhook signatures (e.g. WooCommerce X-WC-Webhook-Signature)
   */
  async getDecryptedWebhookSecret(tenantId: string, channel: string): Promise<string | null> {
    try {
      const result = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .select('webhook_secret')
        .first();

      if (!result?.webhook_secret) {
        return null;
      }

      return encryptionService.decryptIfNeeded(result.webhook_secret);
    } catch (error) {
      logger.error('Error getting decrypted webhook secret', {
        tenantId,
        channel,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Get decrypted API secret for a tenant channel (internal use only)
   */
  async getDecryptedConsumerSecret(tenantId: string, channel: string): Promise<string | null> {
    try {
      const result = await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .select('consumer_secret')
        .first();

      if (!result?.consumer_secret) {
        return null;
      }

      return encryptionService.decrypt(result.consumer_secret);
    } catch (error) {
      logger.error('Error getting decrypted API secret', {
        tenantId,
        channel,
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Delete channel config for a tenant
   */
  async deleteChannelConfig(tenantId: string, channel: string): Promise<void> {
    try {
      await db(this.tableName)
        .where({ tenant_id: tenantId, channel: channel.toLowerCase() })
        .delete();

      logger.info('Tenant channel config deleted', {
        tenantId,
        channel,
      });
    } catch (error) {
      logger.error('Error deleting tenant channel config', {
        tenantId,
        channel,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }
}

export const tenantChannelConfigService = new TenantChannelConfigService();

