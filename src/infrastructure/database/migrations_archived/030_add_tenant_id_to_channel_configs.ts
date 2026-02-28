/**
 * Migration: Add tenant_id to channel_configs table
 *
 * Adds tenant_id foreign key to channel_configs table for multi-tenant support
 * Allows tenants to have their own channel configurations
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    // Add tenant_id foreign key (nullable to support global channels)
    table.uuid('tenant_id').nullable().references('id').inTable('tenants').onDelete('CASCADE');

    // Add index for tenant_id
    table.index('tenant_id', 'idx_channel_configs_tenant_id');

    // Add composite index for tenant_id and channel (for efficient lookups)
    table.index(['tenant_id', 'channel'], 'idx_channel_configs_tenant_channel');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('channel_configs', (table) => {
    table.dropIndex('idx_channel_configs_tenant_channel');
    table.dropIndex('idx_channel_configs_tenant_id');
    table.dropColumn('tenant_id');
  });
}
