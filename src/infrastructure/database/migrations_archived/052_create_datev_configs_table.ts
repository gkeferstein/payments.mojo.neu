/**
 * Migration: Create datev_configs table
 *
 * Creates the datev_configs table for tenant-specific DATEV export configuration.
 * Each tenant can configure their chart of accounts (SKR03/SKR04) and account mappings
 * for DATEV-compliant invoice exports.
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('datev_configs', (table) => {
    // Primary key: tenant_id (one config per tenant)
    table.uuid('tenant_id').primary().references('id').inTable('tenants').onDelete('CASCADE');

    // Chart of accounts (SKR03 or SKR04)
    table.string('chart_of_accounts', 10).notNullable().defaultTo('SKR03'); // 'SKR03' or 'SKR04'

    // Revenue accounts (Erlöskonten)
    table.string('revenue_account_19', 10).notNullable().defaultTo('8400'); // Erlöse 19% USt
    table.string('revenue_account_7', 10).notNullable().defaultTo('8401'); // Erlöse 7% USt
    table.string('revenue_account_0', 10).notNullable().defaultTo('8402'); // Erlöse steuerfrei

    // Tax accounts (Vorsteuerkonten)
    table.string('tax_account_19', 10).notNullable().defaultTo('1776'); // Vorsteuer 19%
    table.string('tax_account_7', 10).notNullable().defaultTo('1777'); // Vorsteuer 7%

    // Bank account (optional - for payment receipts)
    table.string('bank_account', 10); // Bankkonto für Zahlungseingänge

    // Enable/disable DATEV export for this tenant
    table.boolean('enabled').notNullable().defaultTo(true);

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_datev_configs_updated_at
    BEFORE UPDATE ON datev_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_datev_configs_updated_at ON datev_configs');
  await knex.schema.dropTableIfExists('datev_configs');
}

