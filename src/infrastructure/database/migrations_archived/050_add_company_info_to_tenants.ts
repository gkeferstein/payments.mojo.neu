/**
 * Migration: Add company information to tenants table
 *
 * Enables tenants (German merchants) to configure their company details
 * for proper invoice generation. This is essential for:
 * - GOBD-compliant invoices in Germany
 * - Proper VAT/USt-IdNr. display on invoices
 * - Professional business documents
 *
 * Note: The platform (MOJO LLC. Texas) is separate from tenant company data.
 * Tenants issue invoices to their customers using their own company details.
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tenants', (table) => {
    // Company identification
    table.string('company_name', 255);
    table.string('company_legal_form', 100); // e.g., 'GmbH', 'UG', 'Einzelunternehmen'

    // Company address
    table.string('company_address_line1', 255);
    table.string('company_address_line2', 255);
    table.string('company_city', 100);
    table.string('company_postal_code', 20);
    table.string('company_country', 2).defaultTo('DE'); // ISO 3166-1 alpha-2

    // Tax information (critical for German invoices)
    table.string('company_vat_number', 50); // USt-IdNr. (e.g., DE123456789)
    table.string('company_tax_id', 50); // Steuernummer (e.g., 123/456/78901)

    // Contact information
    table.string('company_email', 255);
    table.string('company_phone', 50);
    table.string('company_website', 255);

    // Bank details (optional, for invoice footer)
    table.string('company_bank_name', 255);
    table.string('company_iban', 34);
    table.string('company_bic', 11);

    // Registration information (Handelsregister)
    table.string('company_register_court', 255); // e.g., 'Amtsgericht Köln'
    table.string('company_register_number', 100); // e.g., 'HRB 12345'

    // Managing director / owner
    table.string('company_managing_director', 255);
  });

  // Add index for VAT number lookups
  await knex.schema.alterTable('tenants', (table) => {
    table.index('company_vat_number', 'idx_tenants_vat_number');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tenants', (table) => {
    table.dropIndex('company_vat_number', 'idx_tenants_vat_number');
  });

  await knex.schema.alterTable('tenants', (table) => {
    table.dropColumn('company_name');
    table.dropColumn('company_legal_form');
    table.dropColumn('company_address_line1');
    table.dropColumn('company_address_line2');
    table.dropColumn('company_city');
    table.dropColumn('company_postal_code');
    table.dropColumn('company_country');
    table.dropColumn('company_vat_number');
    table.dropColumn('company_tax_id');
    table.dropColumn('company_email');
    table.dropColumn('company_phone');
    table.dropColumn('company_website');
    table.dropColumn('company_bank_name');
    table.dropColumn('company_iban');
    table.dropColumn('company_bic');
    table.dropColumn('company_register_court');
    table.dropColumn('company_register_number');
    table.dropColumn('company_managing_director');
  });
}

