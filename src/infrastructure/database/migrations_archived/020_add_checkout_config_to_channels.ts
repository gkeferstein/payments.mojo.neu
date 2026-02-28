/**
 * Migration: Add checkout configuration fields to channel_configs table
 *
 * Adds:
 * - default_ui_mode: Default UI mode for checkout (embedded or redirect)
 * - checkout_config: JSON configuration for checkout settings
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    // Default UI mode for checkout (embedded or redirect)
    table.string('default_ui_mode', 20).defaultTo('redirect');

    // Checkout configuration (JSON)
    table.jsonb('checkout_config').defaultTo('{}');
    // Example: { allowed_providers: ['stripe'], default_provider: 'stripe', require_customer_address: false }
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    table.dropColumn('default_ui_mode');
    table.dropColumn('checkout_config');
  });
}
