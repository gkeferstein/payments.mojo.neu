/**
 * Migration: Extend idempotency_keys table for race condition protection
 * 
 * Changes:
 * - Add 'status' column to track processing state
 * - Make status_code and response_body nullable (filled after processing)
 * - Update unique constraint to include endpoint and method
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('idempotency_keys', (table) => {
    // Add status column - 'processing' while request is in flight, 'completed' after
    table.string('status', 20).notNullable().defaultTo('completed');
    
    // Make these nullable since they're not known at INSERT time
    table.integer('status_code').nullable().alter();
  });
  
  // Drop the old unique constraint on just 'key' and create a composite one
  // Note: In PostgreSQL, dropping a unique constraint also drops the associated index
  await knex.raw(`
    ALTER TABLE idempotency_keys DROP CONSTRAINT IF EXISTS idempotency_keys_key_unique;
    DROP INDEX IF EXISTS idx_idempotency_keys_key;
  `);
  
  // Create composite unique index on (key, endpoint, method)
  await knex.raw(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_idempotency_keys_composite 
    ON idempotency_keys (key, endpoint, method);
  `);
  
  // Index on status for cleanup queries
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS idx_idempotency_keys_status 
    ON idempotency_keys (status);
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Remove new indexes
  await knex.raw(`
    DROP INDEX IF EXISTS idx_idempotency_keys_composite;
    DROP INDEX IF EXISTS idx_idempotency_keys_status;
  `);
  
  // Restore original unique constraint on key
  await knex.raw(`
    ALTER TABLE idempotency_keys ADD CONSTRAINT idempotency_keys_key_unique UNIQUE (key);
  `);
  
  await knex.schema.alterTable('idempotency_keys', (table) => {
    table.dropColumn('status');
    table.integer('status_code').notNullable().alter();
  });
}

