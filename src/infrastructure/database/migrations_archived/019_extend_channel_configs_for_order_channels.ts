/**
 * Migration: Extend channel_configs table for Order Channel configuration
 *
 * Adds fields for Order Channel API keys, webhook secrets, and callback URLs
 * This allows configuring WooCommerce, POS, and B2B channels via UI instead of .env
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    // Order Channel API Configuration (encrypted)
    table.text('api_key'); // API Key for the channel (e.g., WooCommerce REST API Key)
    table.text('api_secret'); // API Secret for the channel
    table.text('webhook_secret'); // Webhook secret for validating incoming webhooks

    // URLs
    table.text('base_url'); // Base URL of the channel (e.g., https://shop.example.com)
    table.text('callback_url'); // URL to send callbacks to (optional, can be auto-generated)
    table.text('webhook_url'); // URL where channel should send webhooks (for display/configuration)

    // Additional configuration (JSON)
    table.jsonb('order_channel_config').defaultTo('{}');
    // Example for WooCommerce: { consumer_key, consumer_secret, version: 'wc/v3' }
    // Example for POS: { terminal_id, merchant_id }

    // Test status
    table.timestamp('last_test_at');
    table.string('last_test_status', 50); // 'success', 'failed', 'never_tested'
    table.text('last_test_message'); // Error message if failed
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    table.dropColumn('api_key');
    table.dropColumn('api_secret');
    table.dropColumn('webhook_secret');
    table.dropColumn('base_url');
    table.dropColumn('callback_url');
    table.dropColumn('webhook_url');
    table.dropColumn('order_channel_config');
    table.dropColumn('last_test_at');
    table.dropColumn('last_test_status');
    table.dropColumn('last_test_message');
  });
}
