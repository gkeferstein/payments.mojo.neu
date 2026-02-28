/**
 * Migration: Create tax_settings table
 *
 * Stores tax calculation and reserve settings for tenants
 * Enables Steuerplaner feature with virtual reserves and expense tracking
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('tax_settings', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant reference (one-to-one relationship)
    table.uuid('tenant_id').notNullable().unique().references('id').inTable('tenants').onDelete('CASCADE');

    // Business type for tax calculation
    table.enum('business_type', ['freiberufler', 'gewerbe', 'gbr', 'gmbh', 'ug']).notNullable().defaultTo('freiberufler');
    table.boolean('is_heilberuf').notNullable().defaultTo(true); // Freiberufler = Heilberuf (default)
    table.string('bundesland', 50); // For Gewerbesteuer calculation (e.g., 'NW', 'BY')

    // Expenses configuration
    table.enum('expenses_mode', ['percentage', 'fixed_monthly', 'fixed_yearly']).notNullable().defaultTo('percentage');
    table.decimal('expenses_percent', 5, 4).defaultTo(0.30); // 0.30 = 30%
    table.decimal('expenses_monthly', 12, 2); // Fixed monthly expenses
    table.decimal('expenses_yearly', 12, 2); // Fixed yearly expenses

    // Virtual reserves (tracking only, not real Stripe reserves)
    table.boolean('auto_reserve_enabled').notNullable().defaultTo(false);
    table.decimal('reserve_percent', 5, 4).defaultTo(0.20); // 0.20 = 20% of income
    table.decimal('current_reserve_balance', 12, 2).defaultTo(0); // User-entered current balance

    // Vorauszahlungen tracking
    table.timestamp('first_tax_return_date'); // When first tax return was filed
    table.timestamp('last_vorauszahlung_date'); // Last vorauszahlung paid

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_tax_settings_tenant_id');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_tax_settings_updated_at
    BEFORE UPDATE ON tax_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_tax_settings_updated_at ON tax_settings');
  await knex.schema.dropTableIfExists('tax_settings');
}

