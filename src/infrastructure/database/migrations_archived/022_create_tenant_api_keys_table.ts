/**
 * Migration: Create tenant_api_keys table
 *
 * Creates the tenant_api_keys table for tenant-specific API key authentication
 * Each tenant can have multiple API keys
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tenant_api_keys', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant reference
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');

    // API key information
    table.string('name', 255).notNullable();
    table.string('key_hash', 255).notNullable(); // Hashed API key
    table.string('key_prefix', 20).notNullable(); // First 8 chars for identification

    // Status
    table.enum('status', ['active', 'revoked']).notNullable().defaultTo('active');

    // Last used timestamp
    table.timestamp('last_used_at');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('revoked_at');

    // Indexes
    table.index('tenant_id', 'idx_tenant_api_keys_tenant_id');
    table.index('key_hash', 'idx_tenant_api_keys_key_hash');
    table.index('status', 'idx_tenant_api_keys_status');
    table.index('created_at', 'idx_tenant_api_keys_created_at');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_tenant_api_keys_updated_at
    BEFORE UPDATE ON tenant_api_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_tenant_api_keys_updated_at ON tenant_api_keys');
  await knex.schema.dropTableIfExists('tenant_api_keys');
}
