/**
 * Channel Configuration Service
 * Manages feature flags and routing decisions for channels
 * Allows parallel operation: existing direct Stripe connection + Payment Hub
 *
 * Now uses database persistence instead of in-memory storage
 * Secrets are encrypted before storage using EncryptionService
 */

import { db } from '../database/connection';
import { logger } from '../logging/logger';
import { auditLogService } from '../audit';
import { encryptionService } from './encryption.service';

export interface ChannelConfig {
  channel: string; // 'woocommerce', 'pos', etc.
  enabled: boolean; // If true, channel is enabled (Platform Admin can enable/disable, Tenants only see enabled)
  use_payment_hub: boolean; // If true, route through Payment Hub
  shadow_mode: boolean; // If true, only monitor (read-only), don't interfere
  callback_enabled: boolean; // If true, send callbacks back to channel
  // Order Channel Configuration
  api_key?: string; // API Key for the channel (encrypted in DB)
  api_secret?: string; // API Secret for the channel (encrypted in DB)
  webhook_secret?: string; // Webhook secret (encrypted in DB)
  base_url?: string; // Base URL of the channel
  callback_url?: string; // URL to send callbacks to
  webhook_url?: string; // URL where channel should send webhooks
  order_channel_config?: Record<string, any>; // Additional configuration
  // Checkout Configuration
  default_ui_mode?: 'embedded' | 'redirect'; // Default UI mode for checkout
  checkout_config?: {
    allowed_providers?: string[]; // Allowed payment providers for this channel
    default_provider?: string; // Default payment provider
    require_customer_address?: boolean; // Whether customer address is required
  };
  last_test_at?: Date;
  last_test_status?: string;
  last_test_message?: string;
}

export class ChannelConfigService {
  /**
   * Get configuration for a channel from database
   * Returns masked secrets (***) for security
   */
  static async getChannelConfig(channel: string): Promise<ChannelConfig> {
    try {
      const result = await db('channel_configs').where('channel', channel.toLowerCase()).first();

      if (result) {
        // Parse checkout_config if it exists
        let checkoutConfig = {};
        if (result.checkout_config) {
          checkoutConfig =
            typeof result.checkout_config === 'string'
              ? JSON.parse(result.checkout_config)
              : result.checkout_config || {};
        }

        return {
          channel: result.channel,
          enabled: result.enabled ?? false,
          use_payment_hub: result.use_payment_hub,
          shadow_mode: result.shadow_mode,
          callback_enabled: result.callback_enabled,
          // Mask encrypted secrets (don't decrypt for display)
          api_key: result.api_key ? '***' : undefined,
          api_secret: result.api_secret ? '***' : undefined,
          webhook_secret: result.webhook_secret ? '***' : undefined,
          base_url: result.base_url,
          callback_url: result.callback_url,
          webhook_url: result.webhook_url,
          order_channel_config:
            typeof result.order_channel_config === 'string'
              ? JSON.parse(result.order_channel_config)
              : result.order_channel_config || {},
          default_ui_mode: result.default_ui_mode || 'redirect',
          checkout_config: checkoutConfig,
          last_test_at: result.last_test_at,
          last_test_status: result.last_test_status,
          last_test_message: result.last_test_message,
        };
      }

      // Default: shadow mode (monitoring only, no interference)
      return {
        channel: channel.toLowerCase(),
        enabled: false,
        use_payment_hub: false,
        shadow_mode: true,
        callback_enabled: false,
        order_channel_config: {},
        default_ui_mode: 'redirect',
        checkout_config: {},
      };
    } catch (error) {
      logger.error(`Error getting channel config for ${channel}`, {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      // Fallback to defaults on error
      return {
        channel: channel.toLowerCase(),
        enabled: false,
        use_payment_hub: false,
        shadow_mode: true,
        callback_enabled: false,
        order_channel_config: {},
        default_ui_mode: 'redirect',
        checkout_config: {},
      };
    }
  }

  /**
   * Get decrypted API key for a channel (for internal use only)
   * Use with caution - only for operations that need the actual key
   */
  static async getDecryptedApiKey(channel: string): Promise<string | null> {
    try {
      const result = await db('channel_configs')
        .where('channel', channel.toLowerCase())
        .select('api_key')
        .first();

      if (!result || !result.api_key) {
        return null;
      }

      // Decrypt if encrypted, otherwise return as-is (for backwards compatibility)
      return encryptionService.decryptIfNeeded(result.api_key);
    } catch (error) {
      logger.error(`Error getting decrypted API key for ${channel}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Get decrypted webhook secret for a channel (for internal use only)
   */
  static async getDecryptedWebhookSecret(channel: string): Promise<string | null> {
    try {
      const result = await db('channel_configs')
        .where('channel', channel.toLowerCase())
        .select('webhook_secret')
        .first();

      if (!result || !result.webhook_secret) {
        return null;
      }

      return encryptionService.decryptIfNeeded(result.webhook_secret);
    } catch (error) {
      logger.error(`Error getting decrypted webhook secret for ${channel}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  /**
   * Synchronous version for backward compatibility (uses defaults if DB unavailable)
   * Use async version when possible
   */
  static getChannelConfigSync(channel: string): ChannelConfig {
    // Return defaults - async version should be used instead
    return {
      channel: channel.toLowerCase(),
      enabled: false,
      use_payment_hub: false,
      shadow_mode: true,
      callback_enabled: false,
      order_channel_config: {},
      default_ui_mode: 'redirect',
      checkout_config: {},
    };
  }

  /**
   * Check if channel should use Payment Hub for processing
   */
  static async shouldUsePaymentHub(channel: string): Promise<boolean> {
    const config = await this.getChannelConfig(channel);
    return config.use_payment_hub && !config.shadow_mode;
  }

  /**
   * Check if channel is in shadow mode (monitoring only)
   */
  static async isShadowMode(channel: string): Promise<boolean> {
    const config = await this.getChannelConfig(channel);
    return config.shadow_mode;
  }

  /**
   * Check if callbacks should be sent to channel
   */
  static async shouldSendCallbacks(channel: string): Promise<boolean> {
    const config = await this.getChannelConfig(channel);
    return config.callback_enabled && !config.shadow_mode;
  }

  /**
   * Update channel configuration in database
   * Automatically encrypts sensitive fields (api_key, api_secret, webhook_secret)
   */
  static async updateChannelConfig(
    channel: string,
    config: Partial<ChannelConfig>,
    changedBy: string = 'system',
    requestId?: string
  ): Promise<ChannelConfig> {
    const channelName = channel.toLowerCase();

    try {
      const existing = await db('channel_configs').where('channel', channelName).first();

      const updateData: any = {
        updated_at: db.fn.now(),
      };

      // Track changes for audit log
      const changes: Array<{ field: string; oldValue: any; newValue: any }> = [];

      if (config.enabled !== undefined) {
        const newValue = Boolean(config.enabled);
        if (existing && existing.enabled !== newValue) {
          changes.push({ field: 'enabled', oldValue: existing.enabled, newValue });
        }
        updateData.enabled = newValue;
      }
      if (config.use_payment_hub !== undefined) {
        const newValue = Boolean(config.use_payment_hub);
        if (existing && existing.use_payment_hub !== newValue) {
          changes.push({ field: 'use_payment_hub', oldValue: existing.use_payment_hub, newValue });
        }
        updateData.use_payment_hub = newValue;
      }
      if (config.shadow_mode !== undefined) {
        const newValue = Boolean(config.shadow_mode);
        if (existing && existing.shadow_mode !== newValue) {
          changes.push({ field: 'shadow_mode', oldValue: existing.shadow_mode, newValue });
        }
        updateData.shadow_mode = newValue;
      }
      if (config.callback_enabled !== undefined) {
        const newValue = Boolean(config.callback_enabled);
        if (existing && existing.callback_enabled !== newValue) {
          changes.push({
            field: 'callback_enabled',
            oldValue: existing.callback_enabled,
            newValue,
          });
        }
        updateData.callback_enabled = newValue;
      }

      // Order Channel Configuration
      // Encrypt sensitive data before saving
      if (config.api_key !== undefined) {
        // Only encrypt if not already encrypted (allows updating without re-encrypting)
        updateData.api_key = encryptionService.encryptIfNeeded(config.api_key);
        if (existing && existing.api_key !== updateData.api_key) {
          changes.push({
            field: 'api_key',
            oldValue: existing.api_key ? '***' : null,
            newValue: '***',
          });
        }
      }
      if (config.api_secret !== undefined) {
        updateData.api_secret = encryptionService.encryptIfNeeded(config.api_secret);
        if (existing && existing.api_secret !== updateData.api_secret) {
          changes.push({
            field: 'api_secret',
            oldValue: existing.api_secret ? '***' : null,
            newValue: '***',
          });
        }
      }
      if (config.webhook_secret !== undefined) {
        updateData.webhook_secret = encryptionService.encryptIfNeeded(config.webhook_secret);
        if (existing && existing.webhook_secret !== updateData.webhook_secret) {
          changes.push({
            field: 'webhook_secret',
            oldValue: existing.webhook_secret ? '***' : null,
            newValue: '***',
          });
        }
      }
      if (config.base_url !== undefined) {
        updateData.base_url = config.base_url;
        if (existing && existing.base_url !== config.base_url) {
          changes.push({
            field: 'base_url',
            oldValue: existing.base_url,
            newValue: config.base_url,
          });
        }
      }
      if (config.callback_url !== undefined) {
        updateData.callback_url = config.callback_url;
        if (existing && existing.callback_url !== config.callback_url) {
          changes.push({
            field: 'callback_url',
            oldValue: existing.callback_url,
            newValue: config.callback_url,
          });
        }
      }
      if (config.webhook_url !== undefined) {
        updateData.webhook_url = config.webhook_url;
        if (existing && existing.webhook_url !== config.webhook_url) {
          changes.push({
            field: 'webhook_url',
            oldValue: existing.webhook_url,
            newValue: config.webhook_url,
          });
        }
      }
      if (config.order_channel_config !== undefined) {
        updateData.order_channel_config = JSON.stringify(config.order_channel_config);
        if (existing) {
          const oldConfig =
            typeof existing.order_channel_config === 'string'
              ? JSON.parse(existing.order_channel_config)
              : existing.order_channel_config || {};
          const newConfig = config.order_channel_config || {};
          if (JSON.stringify(oldConfig) !== JSON.stringify(newConfig)) {
            changes.push({
              field: 'order_channel_config',
              oldValue: oldConfig,
              newValue: newConfig,
            });
          }
        }
      }

      if (existing) {
        // Update existing record
        await db('channel_configs').where('channel', channelName).update(updateData);

        // Log each change to audit log
        for (const change of changes) {
          await auditLogService.logConfigChange(
            'channel_config',
            channelName,
            change.field,
            change.oldValue,
            change.newValue,
            changedBy,
            `Channel config ${change.field} updated`,
            requestId
          );
        }
      } else {
        // Insert new record
        await db('channel_configs').insert({
          channel: channelName,
          use_payment_hub:
            config.use_payment_hub !== undefined ? Boolean(config.use_payment_hub) : false,
          shadow_mode: config.shadow_mode !== undefined ? Boolean(config.shadow_mode) : true,
          callback_enabled:
            config.callback_enabled !== undefined ? Boolean(config.callback_enabled) : false,
          api_key: config.api_key ? encryptionService.encryptIfNeeded(config.api_key) : null,
          api_secret: config.api_secret
            ? encryptionService.encryptIfNeeded(config.api_secret)
            : null,
          webhook_secret: config.webhook_secret
            ? encryptionService.encryptIfNeeded(config.webhook_secret)
            : null,
          base_url: config.base_url || null,
          callback_url: config.callback_url || null,
          webhook_url: config.webhook_url || null,
          order_channel_config: config.order_channel_config
            ? JSON.stringify(config.order_channel_config)
            : '{}',
          default_ui_mode: config.default_ui_mode || 'redirect',
          checkout_config: config.checkout_config ? JSON.stringify(config.checkout_config) : '{}',
          created_at: db.fn.now(),
          updated_at: db.fn.now(),
        });

        // Log creation
        await auditLogService.log({
          entity_type: 'channel_config',
          entity_id: channelName,
          action: 'create',
          changed_by: changedBy,
          change_reason: 'Channel config created',
          request_id: requestId,
        });
      }

      // Return updated config
      return await this.getChannelConfig(channel);
    } catch (error) {
      logger.error(`Error updating channel config for ${channel}`, {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      throw error;
    }
  }

  /**
   * Test channel connection (e.g., WooCommerce API)
   * Returns success status and message
   */
  static async testChannelConnection(
    channel: string,
    testConfig?: {
      base_url?: string;
      api_key?: string;
      api_secret?: string;
    }
  ): Promise<{ success: boolean; message: string }> {
    const channelName = channel.toLowerCase();

    try {
      // Get current config from DB if testConfig not provided
      let config: ChannelConfig;
      if (testConfig && testConfig.base_url && testConfig.api_key && testConfig.api_secret) {
        // Use provided test config (from request body - these are plain text)
        // Only use testConfig if ALL required values are actually provided
        const existing = await db('channel_configs').where('channel', channelName).first();

        config = {
          channel: channelName,
          enabled: existing?.enabled ?? false,
          use_payment_hub: existing?.use_payment_hub ?? false,
          shadow_mode: existing?.shadow_mode ?? true,
          callback_enabled: existing?.callback_enabled ?? false,
          base_url: testConfig.base_url,
          api_key: testConfig.api_key,
          api_secret: testConfig.api_secret,
        };
      } else {
        // Use current config from DB (but need to decrypt secrets)
        const existing = await db('channel_configs').where('channel', channelName).first();

        if (!existing) {
          return { success: false, message: 'Channel configuration not found' };
        }

        // Decrypt secrets for testing (use decryptIfNeeded to handle both encrypted and plain text)
        const apiKey = encryptionService.decryptIfNeeded(existing.api_key) || undefined;
        const apiSecret = encryptionService.decryptIfNeeded(existing.api_secret) || undefined;

        config = {
          channel: channelName,
          enabled: existing.enabled ?? false,
          use_payment_hub: existing.use_payment_hub ?? false,
          shadow_mode: existing.shadow_mode ?? true,
          callback_enabled: existing.callback_enabled ?? false,
          base_url: existing.base_url,
          api_key: apiKey,
          api_secret: apiSecret,
        };
      }

      // Test based on channel type
      if (channelName === 'woocommerce') {
        return await this.testWooCommerceConnection(config);
      } else if (channelName === 'pos') {
        return { success: false, message: 'POS connection testing not yet implemented' };
      } else if (channelName === 'b2b') {
        return { success: false, message: 'B2B connection testing not yet implemented' };
      } else {
        return { success: false, message: `Unknown channel: ${channelName}` };
      }
    } catch (error: any) {
      logger.error('Error testing channel connection', {
        channel: channelName,
        error: error.message,
        stack: error.stack,
      });
      return {
        success: false,
        message: error.message || 'Error testing connection',
      };
    }
  }

  /**
   * Test WooCommerce API connection
   */
  private static async testWooCommerceConnection(
    config: ChannelConfig
  ): Promise<{ success: boolean; message: string }> {
    if (!config.base_url || !config.api_key || !config.api_secret) {
      return {
        success: false,
        message: 'Base URL, API Key, and API Secret are required',
      };
    }

    try {
      // Clean base URL (remove trailing slash)
      const baseUrl = config.base_url.replace(/\/$/, '');

      // WooCommerce REST API endpoint to test
      // We use /wp-json/wc/v3/system_status as it requires authentication and returns quickly
      const testUrl = `${baseUrl}/wp-json/wc/v3/system_status`;

      // Create Basic Auth header for WooCommerce REST API
      const auth = Buffer.from(`${config.api_key}:${config.api_secret}`).toString('base64');

      // Make request with timeout (using native fetch in Node.js 18+)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

      let response: Response;
      try {
        response = await fetch(testUrl, {
          method: 'GET',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
      } catch (fetchError: any) {
        clearTimeout(timeoutId);
        if (fetchError.name === 'AbortError') {
          const errorMessage =
            'Connection timeout. Please check your Base URL and network connection.';
          await db('channel_configs').where('channel', config.channel).update({
            last_test_at: db.fn.now(),
            last_test_status: 'failed',
            last_test_message: errorMessage,
            updated_at: db.fn.now(),
          });
          return {
            success: false,
            message: errorMessage,
          };
        }
        throw fetchError;
      }

      if (response.ok) {
        // Connection successful
        // Update last_test_at, last_test_status in database
        await db('channel_configs').where('channel', config.channel).update({
          last_test_at: db.fn.now(),
          last_test_status: 'success',
          last_test_message: 'Connection successful',
          updated_at: db.fn.now(),
        });

        return {
          success: true,
          message: 'Connection successful! WooCommerce API is reachable.',
        };
      } else if (response.status === 401) {
        const errorMessage = 'Authentication failed. Please check your API Key and Secret.';

        await db('channel_configs').where('channel', config.channel).update({
          last_test_at: db.fn.now(),
          last_test_status: 'failed',
          last_test_message: errorMessage,
          updated_at: db.fn.now(),
        });

        return {
          success: false,
          message: errorMessage,
        };
      } else {
        const errorMessage = `Connection failed with status ${response.status}. Please check your Base URL.`;

        await db('channel_configs').where('channel', config.channel).update({
          last_test_at: db.fn.now(),
          last_test_status: 'failed',
          last_test_message: errorMessage,
          updated_at: db.fn.now(),
        });

        return {
          success: false,
          message: errorMessage,
        };
      }
    } catch (error: any) {
      const errorMessage = error.message || 'Connection test failed';

      // Update database with error
      await db('channel_configs').where('channel', config.channel).update({
        last_test_at: db.fn.now(),
        last_test_status: 'failed',
        last_test_message: errorMessage,
        updated_at: db.fn.now(),
      });

      return {
        success: false,
        message: errorMessage.includes('timeout')
          ? 'Connection timeout. Please check your Base URL and network connection.'
          : errorMessage,
      };
    }
  }
}
