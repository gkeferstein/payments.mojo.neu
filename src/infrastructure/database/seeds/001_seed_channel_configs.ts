/**
 * Seed: Channel Configurations
 * Pre-configures WooCommerce and other channels with sensible defaults
 */

import { Knex } from 'knex';
import { logger } from '../../logging/logger';

export async function seed(knex: Knex): Promise<void> {
  // Check if channel_configs table exists
  const hasTable = await knex.schema.hasTable('channel_configs');
  if (!hasTable) {
    logger.warn('channel_configs table does not exist. Please run migrations first.');
    return;
  }

  // Check if data already exists
  const existing = await knex('channel_configs').select('channel');
  const existingChannels = existing.map((row) => row.channel);

  const configs = [
    {
      channel: 'woocommerce',
      use_payment_hub: true, // Enable Payment Hub by default for WooCommerce
      shadow_mode: false, // Start in active mode (not shadow mode)
      callback_enabled: true, // Enable callbacks for order updates
    },
    {
      channel: 'pos',
      use_payment_hub: false,
      shadow_mode: true, // Start in shadow mode for POS
      callback_enabled: false,
    },
    {
      channel: 'b2b',
      use_payment_hub: false,
      shadow_mode: true, // Start in shadow mode for B2B
      callback_enabled: false,
    },
  ];

  for (const config of configs) {
    if (existingChannels.includes(config.channel)) {
      // Update existing configuration
      await knex('channel_configs').where('channel', config.channel).update({
        use_payment_hub: config.use_payment_hub,
        shadow_mode: config.shadow_mode,
        callback_enabled: config.callback_enabled,
        updated_at: knex.fn.now(),
      });
      logger.info(`Updated configuration for ${config.channel}`);
    } else {
      // Insert new configuration
      await knex('channel_configs').insert({
        ...config,
        created_at: knex.fn.now(),
        updated_at: knex.fn.now(),
      });
      logger.info(`Inserted configuration for ${config.channel}`);
    }
  }

  logger.info('Channel configurations seeded successfully!');
}
