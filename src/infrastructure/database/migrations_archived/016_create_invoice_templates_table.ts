/**
 * Migration: Create invoice_templates table
 *
 * Stores HTML templates for invoice PDF generation
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('invoice_templates', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Template identification
    table.string('name', 100).notNullable().unique(); // Template name (e.g., "Standard", "Credit Note")
    table.text('description'); // Description of the template

    // Template content
    table.text('html_content').notNullable(); // HTML template with placeholders

    // Template configuration
    table.boolean('is_default').notNullable().defaultTo(false); // Is this the default template?
    table.enum('type', ['standard', 'credit_note']).notNullable().defaultTo('standard'); // Template type

    // Additional metadata (CSS, logo path, etc.)
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('name', 'idx_invoice_templates_name');
    table.index('type', 'idx_invoice_templates_type');
    table.index('is_default', 'idx_invoice_templates_is_default');
    table.index(['type', 'is_default'], 'idx_invoice_templates_type_default');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_invoice_templates_updated_at
    BEFORE UPDATE ON invoice_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // Insert default templates (optional - can be done via API later)
  // We'll skip this for now as templates should be created via API
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_invoice_templates_updated_at ON invoice_templates');
  await knex.schema.dropTableIfExists('invoice_templates');
}
