/**
 * Migration: Create invoices table
 *
 * Creates the invoices table for invoice management
 * Links invoices to orders and stores invoice-specific data
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('invoices', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Order reference
    table.uuid('order_id').notNullable().references('id').inTable('orders').onDelete('CASCADE');

    // Invoice number (unique, assigned when issued)
    table.string('invoice_number', 100).unique();

    // Invoice type
    table.enum('type', ['standard', 'credit_note']).notNullable().defaultTo('standard');

    // Invoice status
    table
      .enum('status', ['draft', 'issued', 'paid', 'cancelled', 'void'])
      .notNullable()
      .defaultTo('draft');

    // Reference to original invoice (for credit notes)
    table.uuid('original_invoice_id').references('id').inTable('invoices').onDelete('SET NULL');

    // Customer snapshot (JSONB for flexibility)
    table.jsonb('customer_snapshot').defaultTo('{}');

    // Invoice items snapshot (JSONB array of order items at time of creation)
    table.jsonb('invoice_items').defaultTo('[]');

    // Totals (snapshot from order at time of invoice creation)
    table.decimal('subtotal', 12, 2).notNullable().defaultTo(0);
    table.decimal('tax_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('shipping_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('discount_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('grand_total', 12, 2).notNullable().defaultTo(0);

    // Currency
    table.string('currency', 3).notNullable().defaultTo('EUR');

    // Timestamps
    table.timestamp('issued_at'); // When invoice was finalized/issued
    table.timestamp('paid_at'); // When invoice was marked as paid
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // PDF storage
    table.string('pdf_path', 500); // Path to PDF file

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Indexes
    table.index('order_id', 'idx_invoices_order_id');
    table.index('invoice_number', 'idx_invoices_invoice_number');
    table.index('status', 'idx_invoices_status');
    table.index('type', 'idx_invoices_type');
    table.index('created_at', 'idx_invoices_created_at');
    table.index('issued_at', 'idx_invoices_issued_at');
    table.index('original_invoice_id', 'idx_invoices_original_invoice_id');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_invoices_updated_at ON invoices');
  await knex.schema.dropTableIfExists('invoices');
}
