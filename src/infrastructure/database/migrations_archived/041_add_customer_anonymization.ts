/**
 * Migration: Add anonymization fields to customers table
 *
 * Adds fields to track DSGVO "Right to be Forgotten" requests
 * Customers can be anonymized (not deleted) to comply with GoBD retention requirements
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('customers', (table) => {
    // Anonymization tracking
    table.boolean('anonymized').defaultTo(false).notNullable();
    table.timestamp('anonymized_at');
    table.string('anonymization_reason', 500);
    table.string('anonymization_request_id', 100); // Reference to accounts.mojo DataRequest ID
  });

  // Add indexes for anonymization queries
  await knex.schema.alterTable('customers', (table) => {
    table.index('anonymized', 'idx_customers_anonymized');
    table.index('anonymized_at', 'idx_customers_anonymized_at');
    table.index('anonymization_request_id', 'idx_customers_anonymization_request_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('customers', (table) => {
    table.dropIndex('idx_customers_anonymization_request_id');
    table.dropIndex('idx_customers_anonymized_at');
    table.dropIndex('idx_customers_anonymized');

    table.dropColumn('anonymization_request_id');
    table.dropColumn('anonymization_reason');
    table.dropColumn('anonymized_at');
    table.dropColumn('anonymized');
  });
}
