/**
 * Migration: Create tenants table
 *
 * Creates the tenants table for multi-tenant support
 * Stores tenant information including Stripe Connected Account IDs
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tenants', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant information
    table.string('name', 255).notNullable();
    table.string('stripe_connected_account_id', 255); // acct_...

    // Platform fee configuration
    table.decimal('platform_fee_percent', 5, 2).notNullable().defaultTo(2.0);

    // Status
    table.enum('status', ['pending', 'active', 'restricted']).notNullable().defaultTo('pending');

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('stripe_connected_account_id', 'idx_tenants_stripe_account_id');
    table.index('status', 'idx_tenants_status');
    table.index('created_at', 'idx_tenants_created_at');

    // Unique constraint on Stripe account ID
    table.unique(['stripe_connected_account_id'], 'uq_tenants_stripe_account_id');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_tenants_updated_at ON tenants');
  await knex.schema.dropTableIfExists('tenants');
}
