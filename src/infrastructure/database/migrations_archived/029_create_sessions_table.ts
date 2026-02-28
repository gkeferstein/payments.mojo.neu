/**
 * Migration: Create sessions table
 *
 * Stores user sessions for frontend authentication
 * Sessions are created when users log in with API keys (tenant or platform)
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('sessions', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Session identifier (stored in cookie)
    table.string('session_id', 255).notNullable().unique();

    // API Key information
    table.string('api_key_id', 255).notNullable(); // ID of the API key (tenant or platform)
    table.string('api_key_type', 50).notNullable(); // 'tenant' or 'platform'
    table.uuid('tenant_id').nullable(); // Only set for tenant API keys
    table.string('role', 50).notNullable(); // 'tenant_admin' or 'platform_admin'

    // Session metadata
    table.string('ip_address', 45); // IPv4 or IPv6
    table.string('user_agent', 500);
    table.jsonb('metadata').defaultTo('{}');

    // Expiration
    table.timestamp('expires_at').notNullable();

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('last_used_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('session_id', 'idx_sessions_session_id');
    table.index('api_key_id', 'idx_sessions_api_key_id');
    table.index('tenant_id', 'idx_sessions_tenant_id');
    table.index('expires_at', 'idx_sessions_expires_at');
    table.index('last_used_at', 'idx_sessions_last_used_at');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_sessions_updated_at
    BEFORE UPDATE ON sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_sessions_updated_at ON sessions');
  await knex.schema.dropTableIfExists('sessions');
}
