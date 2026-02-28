/**
 * Settings Controller
 * Handles configuration endpoints for Shadow Mode and Channel settings
 */

import { Request, Response } from 'express';
import { ChannelConfigService } from '../../../infrastructure/config/channel-config.service';
import { ConfigService } from '../../../infrastructure/config/config.service';
import { logger } from '../../../infrastructure/logging/logger';
import * as fs from 'fs';
import * as path from 'path';
import { createReadStream } from 'fs';

export class SettingsController {
  /**
   * GET /api/v1/settings
   * Get current system settings
   */
  async getSettings(req: Request, res: Response): Promise<void> {
    try {
      const sandboxMode = ConfigService.isSandboxMode();

      // Check if user is platform admin
      const apiKeyInfo = (req as any).apiKeyInfo;
      const isPlatformAdmin = apiKeyInfo?.role === 'platform_admin';

      // Get all channel configurations from database
      const channels = ['woocommerce', 'pos', 'b2b'];
      const channelConfigs = await Promise.all(
        channels.map(async (channel) => {
          const config = await ChannelConfigService.getChannelConfig(channel);
          return {
            channel: config.channel,
            enabled: config.enabled,
            use_payment_hub: config.use_payment_hub,
            shadow_mode: config.shadow_mode,
            callback_enabled: config.callback_enabled,
            // Order Channel Configuration
            api_key: config.api_key,
            api_secret: config.api_secret,
            webhook_secret: config.webhook_secret,
            base_url: config.base_url,
            callback_url: config.callback_url,
            webhook_url: config.webhook_url,
            order_channel_config: config.order_channel_config,
            last_test_at: config.last_test_at,
            last_test_status: config.last_test_status,
            last_test_message: config.last_test_message,
          };
        })
      );

      // Filter: Tenants only see enabled channels, Platform Admins see all
      const filteredChannelConfigs = isPlatformAdmin
        ? channelConfigs
        : channelConfigs.filter((config) => config.enabled === true);

      res.status(200).json({
        success: true,
        data: {
          sandbox_mode: sandboxMode,
          channels: filteredChannelConfigs,
        },
      });
    } catch (error: any) {
      logger.error('Error getting settings', { error: error.message, stack: error.stack });
      res.status(500).json({
        success: false,
        error: {
          message: error.message || 'Error getting settings',
          code: 'SETTINGS_ERROR',
        },
      });
    }
  }

  /**
   * PUT /api/v1/settings/channels/:channel
   * Update channel configuration
   */
  async updateChannelConfig(req: Request, res: Response): Promise<void> {
    try {
      const { channel } = req.params;
      const { enabled, use_payment_hub, shadow_mode, callback_enabled } = req.body;

      // Only Platform Admins can enable/disable channels
      const apiKeyInfo = (req as any).apiKeyInfo;
      const isPlatformAdmin = apiKeyInfo?.role === 'platform_admin';

      if (enabled !== undefined && !isPlatformAdmin) {
        res.status(403).json({
          success: false,
          error: {
            message: 'Only Platform Admins can enable/disable channels',
            code: 'FORBIDDEN',
          },
        });
        return;
      }

      // Validate channel
      const validChannels = ['woocommerce', 'pos', 'b2b'];
      if (!validChannels.includes(channel.toLowerCase())) {
        res.status(400).json({
          success: false,
          error: {
            message: `Invalid channel. Must be one of: ${validChannels.join(', ')}`,
            code: 'INVALID_CHANNEL',
          },
        });
        return;
      }

      // Get changed_by from request (API key info) - reuse apiKeyInfo from above
      const changedBy = apiKeyInfo ? `api_key:${apiKeyInfo.name || apiKeyInfo.id}` : 'system';
      const requestId = (req as any).requestId;

      // Extract Order Channel Configuration
      const {
        api_key,
        api_secret,
        webhook_secret,
        base_url,
        callback_url,
        webhook_url,
        order_channel_config,
      } = req.body;

      // Update configuration in database
      const updatedConfig = await ChannelConfigService.updateChannelConfig(
        channel.toLowerCase(),
        {
          enabled: enabled !== undefined && isPlatformAdmin ? Boolean(enabled) : undefined,
          use_payment_hub: use_payment_hub !== undefined ? Boolean(use_payment_hub) : undefined,
          shadow_mode: shadow_mode !== undefined ? Boolean(shadow_mode) : undefined,
          callback_enabled: callback_enabled !== undefined ? Boolean(callback_enabled) : undefined,
          // Order Channel Configuration
          api_key: api_key !== undefined ? String(api_key) : undefined,
          api_secret: api_secret !== undefined ? String(api_secret) : undefined,
          webhook_secret: webhook_secret !== undefined ? String(webhook_secret) : undefined,
          base_url: base_url !== undefined ? String(base_url) : undefined,
          callback_url: callback_url !== undefined ? String(callback_url) : undefined,
          webhook_url: webhook_url !== undefined ? String(webhook_url) : undefined,
          order_channel_config:
            order_channel_config !== undefined ? order_channel_config : undefined,
        },
        changedBy,
        requestId
      );

      res.status(200).json({
        success: true,
        message: `Channel ${channel} configuration updated`,
        data: {
          channel: updatedConfig.channel,
          enabled: updatedConfig.enabled,
          use_payment_hub: updatedConfig.use_payment_hub,
          shadow_mode: updatedConfig.shadow_mode,
          callback_enabled: updatedConfig.callback_enabled,
          api_key: updatedConfig.api_key,
          api_secret: updatedConfig.api_secret,
          webhook_secret: updatedConfig.webhook_secret,
          base_url: updatedConfig.base_url,
          callback_url: updatedConfig.callback_url,
          webhook_url: updatedConfig.webhook_url,
          order_channel_config: updatedConfig.order_channel_config,
          last_test_at: updatedConfig.last_test_at,
          last_test_status: updatedConfig.last_test_status,
          last_test_message: updatedConfig.last_test_message,
        },
      });
    } catch (error: any) {
      logger.error('Error updating channel config', { error: error.message, stack: error.stack });
      res.status(500).json({
        success: false,
        error: {
          message: error.message || 'Error updating channel configuration',
          code: 'CHANNEL_CONFIG_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/settings/channels
   * Get all channel configurations
   */
  async getChannelConfigs(req: Request, res: Response): Promise<void> {
    try {
      // Check if user is platform admin
      const apiKeyInfo = (req as any).apiKeyInfo;
      const isPlatformAdmin = apiKeyInfo?.role === 'platform_admin';

      const channels = ['woocommerce', 'pos', 'b2b'];
      const configs = await Promise.all(
        channels.map(async (channel) => {
          const config = await ChannelConfigService.getChannelConfig(channel);
          return {
            channel: config.channel,
            enabled: config.enabled,
            use_payment_hub: config.use_payment_hub,
            shadow_mode: config.shadow_mode,
            callback_enabled: config.callback_enabled,
            // Order Channel Configuration
            api_key: config.api_key,
            api_secret: config.api_secret,
            webhook_secret: config.webhook_secret,
            base_url: config.base_url,
            callback_url: config.callback_url,
            webhook_url: config.webhook_url,
            order_channel_config: config.order_channel_config,
            last_test_at: config.last_test_at,
            last_test_status: config.last_test_status,
            last_test_message: config.last_test_message,
          };
        })
      );

      // Filter: Tenants only see enabled channels, Platform Admins see all
      const filteredConfigs = isPlatformAdmin
        ? configs
        : configs.filter((config) => config.enabled === true);

      res.status(200).json({
        success: true,
        data: filteredConfigs,
      });
    } catch (error: any) {
      logger.error('Error getting channel configs', { error: error.message, stack: error.stack });
      res.status(500).json({
        success: false,
        error: {
          message: error.message || 'Error getting channel configurations',
          code: 'CHANNEL_CONFIGS_ERROR',
        },
      });
    }
  }

  /**
   * POST /api/v1/settings/channels/:channel/test
   * Test channel connection (e.g., WooCommerce API)
   */
  async testChannelConnection(req: Request, res: Response): Promise<void> {
    try {
      const { channel } = req.params;
      const { base_url, api_key, api_secret } = req.body;

      // Validate channel
      const validChannels = ['woocommerce', 'pos', 'b2b'];
      if (!validChannels.includes(channel.toLowerCase())) {
        res.status(400).json({
          success: false,
          error: {
            message: `Invalid channel. Must be one of: ${validChannels.join(', ')}`,
            code: 'INVALID_CHANNEL',
          },
        });
        return;
      }

      // Test connection (with optional test config from request body)
      // Only create testConfig if we have ALL required values for the channel
      // For WooCommerce: base_url, api_key, and api_secret are all required
      // If any are missing, pass undefined so backend uses values from DB
      let testConfig: { base_url: string; api_key: string; api_secret: string } | undefined;

      if (channel.toLowerCase() === 'woocommerce') {
        const trimmedBaseUrl = base_url?.trim();
        const trimmedApiKey = api_key?.trim();
        const trimmedApiSecret = api_secret?.trim();

        // Only create testConfig if ALL three values are provided
        if (trimmedBaseUrl && trimmedApiKey && trimmedApiSecret) {
          testConfig = {
            base_url: trimmedBaseUrl,
            api_key: trimmedApiKey,
            api_secret: trimmedApiSecret,
          };
        }
      } else {
        // For other channels, only base_url is required
        const trimmedBaseUrl = base_url?.trim();
        if (trimmedBaseUrl) {
          testConfig = {
            base_url: trimmedBaseUrl,
            api_key: api_key?.trim() || '',
            api_secret: api_secret?.trim() || '',
          };
        }
      }

      const result = await ChannelConfigService.testChannelConnection(
        channel.toLowerCase(),
        testConfig
      );

      // Get updated config to return last_test_* fields
      const updatedConfig = await ChannelConfigService.getChannelConfig(channel.toLowerCase());

      res.status(200).json({
        success: result.success,
        message: result.message,
        data: {
          success: result.success,
          message: result.message,
          last_test_at: updatedConfig.last_test_at,
          last_test_status: updatedConfig.last_test_status,
          last_test_message: updatedConfig.last_test_message,
        },
      });
    } catch (error: any) {
      logger.error('Error testing channel connection', {
        error: error.message,
        stack: error.stack,
        channel: req.params.channel,
      });
      res.status(500).json({
        success: false,
        error: {
          message: error.message || 'Error testing channel connection',
          code: 'CHANNEL_TEST_ERROR',
        },
      });
    }
  }

  /**
   * GET /api/v1/settings/plugins/:channel/download
   * Download plugin for channel
   */
  async downloadPlugin(req: Request, res: Response): Promise<void> {
    try {
      const { channel } = req.params;

      // Only WooCommerce plugin is available for now
      if (channel.toLowerCase() !== 'woocommerce') {
        res.status(404).json({
          success: false,
          error: {
            message: `Plugin not available for channel: ${channel}`,
            code: 'PLUGIN_NOT_AVAILABLE',
          },
        });
        return;
      }

      // Path to plugin directory (relative to project root)
      const projectRoot = process.cwd();
      const pluginDir = path.join(projectRoot, 'docs/woocommerce-plugin');
      const pluginFile = path.join(pluginDir, 'order-hub-integration.php');

      // Check if plugin file exists
      if (!fs.existsSync(pluginFile)) {
        res.status(404).json({
          success: false,
          error: {
            message: 'Plugin file not found',
            code: 'PLUGIN_NOT_FOUND',
          },
        });
        return;
      }

      // Set headers for file download
      // Include version in filename
      const version = '1.0.2';
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="order-hub-integration-v${version}.php"`
      );
      // Prevent caching
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');

      // Send the PHP file
      const fileStream = createReadStream(pluginFile);
      fileStream.pipe(res);
    } catch (error: any) {
      logger.error('Error downloading plugin', { error: error.message, stack: error.stack });
      res.status(500).json({
        success: false,
        error: {
          message: error.message || 'Error downloading plugin',
          code: 'PLUGIN_DOWNLOAD_ERROR',
        },
      });
    }
  }
}

export const settingsController = new SettingsController();
