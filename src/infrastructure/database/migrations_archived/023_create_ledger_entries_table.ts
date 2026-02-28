/**
 * Migration: Create ledger_entries table
 *
 * Creates the ledger_entries table as single source of truth for all financial transactions
 * Tracks gross amounts, platform fees, processor fees, and net amounts
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('ledger_entries', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant reference
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');

    // Related entities (optional)
    table.uuid('payment_id').references('id').inTable('payments').onDelete('SET NULL');
    table.uuid('order_id').references('id').inTable('orders').onDelete('SET NULL');

    // Entry type
    table.enum('entry_type', ['payment', 'refund', 'dispute', 'fee']).notNullable();

    // Financial amounts (all in minor units, e.g., cents)
    table.decimal('gross_amount', 12, 2).notNullable();
    table.decimal('platform_fee_amount', 12, 2).notNullable().defaultTo(0);
    table.decimal('processor_fee_amount', 12, 2).notNullable().defaultTo(0);
    table.decimal('net_amount_to_tenant', 12, 2).notNullable();

    // Currency
    table.string('currency', 3).notNullable().defaultTo('EUR');

    // Status
    table.enum('status', ['pending', 'completed', 'reversed']).notNullable().defaultTo('pending');

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('completed_at');

    // Indexes
    table.index('tenant_id', 'idx_ledger_entries_tenant_id');
    table.index('payment_id', 'idx_ledger_entries_payment_id');
    table.index('order_id', 'idx_ledger_entries_order_id');
    table.index('entry_type', 'idx_ledger_entries_entry_type');
    table.index('status', 'idx_ledger_entries_status');
    table.index('created_at', 'idx_ledger_entries_created_at');
    table.index(['tenant_id', 'created_at'], 'idx_ledger_entries_tenant_created');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_ledger_entries_updated_at
    BEFORE UPDATE ON ledger_entries
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_ledger_entries_updated_at ON ledger_entries');
  await knex.schema.dropTableIfExists('ledger_entries');
}
