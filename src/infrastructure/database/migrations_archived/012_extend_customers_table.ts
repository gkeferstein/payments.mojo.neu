/**
 * Migration: Extend customers table
 *
 * Adds invoice-related fields to customers table:
 * - Name fields (first_name, last_name)
 * - Company information (company, company_tax_id, vat_number)
 * - Address fields (address_line1, address_line2, city, postal_code, country)
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add invoice-related fields
  await knex.schema.alterTable('customers', (table) => {
    // Name fields
    table.string('first_name', 255);
    table.string('last_name', 255);

    // Company information
    table.string('company', 255);
    table.string('company_tax_id', 100); // Steuernummer
    table.string('vat_number', 100); // USt-IdNr.

    // Address fields
    table.string('address_line1', 255);
    table.string('address_line2', 255);
    table.string('city', 100);
    table.string('postal_code', 20);
    table.string('country', 2); // ISO 3166-1 alpha-2 (e.g., 'DE', 'AT')
  });

  // Add indexes for common queries
  await knex.schema.alterTable('customers', (table) => {
    table.index('company', 'idx_customers_company');
    table.index('vat_number', 'idx_customers_vat_number');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('customers', (table) => {
    table.dropIndex('idx_customers_vat_number');
    table.dropIndex('idx_customers_company');

    table.dropColumn('country');
    table.dropColumn('postal_code');
    table.dropColumn('city');
    table.dropColumn('address_line2');
    table.dropColumn('address_line1');
    table.dropColumn('vat_number');
    table.dropColumn('company_tax_id');
    table.dropColumn('company');
    table.dropColumn('last_name');
    table.dropColumn('first_name');
  });
}
