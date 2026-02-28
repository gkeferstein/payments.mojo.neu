/**
 * Migration: Create tenant_channel_configs table
 *
 * Stores channel configurations per tenant (multi-tenancy support)
 * Each tenant can have their own WooCommerce, POS, etc. credentials
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tenant_channel_configs', (table) => {
    // Composite primary key: tenant_id + channel
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('channel', 50).notNullable(); // 'woocommerce', 'pos', 'api', etc.
    table.primary(['tenant_id', 'channel']);

    // Configuration
    table.boolean('enabled').notNullable().defaultTo(true);
    
    // API Credentials (encrypted)
    table.text('api_key');
    table.text('api_secret');
    table.text('webhook_secret');
    
    // URLs
    table.text('base_url');
    table.text('callback_url');
    table.text('webhook_url');
    
    // Additional configuration (JSON)
    table.jsonb('config').defaultTo('{}');
    
    // Test status
    table.timestamp('last_test_at');
    table.string('last_test_status', 50); // 'success', 'failed', 'pending'
    table.text('last_test_message');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_tenant_channel_configs_tenant_id');
    table.index('channel', 'idx_tenant_channel_configs_channel');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('tenant_channel_configs');
}

