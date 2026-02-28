/**
 * Migration: Create invoice_status_history table
 *
 * Auditing table to track all status changes for invoices
 * Critical for compliance, debugging, and audit trails
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('invoice_status_history', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Invoice reference
    table.uuid('invoice_id').notNullable().references('id').inTable('invoices').onDelete('CASCADE');

    // Status change information
    table.string('old_status', 50);
    table.string('new_status', 50).notNullable();

    // Who/what changed it
    table.string('changed_by', 255); // e.g., 'system', 'api_key:abc123', 'user:admin@example.com'
    table.string('change_reason', 500); // Optional reason for the change

    // Additional context
    table.jsonb('metadata').defaultTo('{}'); // Additional data about the change

    // When it changed
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('invoice_id', 'idx_invoice_status_history_invoice_id');
    table.index('changed_at', 'idx_invoice_status_history_changed_at');
    table.index('new_status', 'idx_invoice_status_history_new_status');
  });

  // Create function to automatically log invoice status changes
  await knex.raw(`
    CREATE OR REPLACE FUNCTION log_invoice_status_change()
    RETURNS TRIGGER AS $$
    BEGIN
      IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO invoice_status_history (invoice_id, old_status, new_status, changed_by, changed_at)
        VALUES (NEW.id, OLD.status, NEW.status, 'trigger', NOW());
      END IF;
      RETURN NEW;
    END;
    $$ language 'plpgsql';
  `);

  await knex.raw(`
    CREATE TRIGGER log_invoice_status_change_trigger
    AFTER UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION log_invoice_status_change();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS log_invoice_status_change_trigger ON invoices');
  await knex.raw('DROP FUNCTION IF EXISTS log_invoice_status_change');
  await knex.schema.dropTableIfExists('invoice_status_history');
}
