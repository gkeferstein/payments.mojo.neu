/**
 * Migration: Create product_entitlements table
 *
 * Defines what entitlements (access rights) a product grants when purchased
 * This is the mapping table between products and the resources they unlock
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('product_entitlements', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Product reference
    table.uuid('product_id').notNullable().references('id').inTable('products').onDelete('CASCADE');

    // Resource definition
    table
      .enum('resource_type', ['course', 'membership', 'bundle', 'service', 'feature'])
      .notNullable();
    table.string('resource_id', 255).notNullable(); // External ID (e.g., course_id from campus)

    // Duration and quantity
    table.integer('duration_days'); // null = unlimited (or follows subscription)
    table.integer('quantity').defaultTo(1); // For features that have limits

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('product_id', 'idx_product_entitlements_product_id');
    table.index('resource_type', 'idx_product_entitlements_resource_type');
    table.index(['resource_type', 'resource_id'], 'idx_product_entitlements_resource');

    // Unique constraint: one product can only grant one entitlement per resource
    table.unique(
      ['product_id', 'resource_type', 'resource_id'],
      'uq_product_entitlements_resource'
    );
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_product_entitlements_updated_at
    BEFORE UPDATE ON product_entitlements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(
    'DROP TRIGGER IF EXISTS update_product_entitlements_updated_at ON product_entitlements'
  );
  await knex.schema.dropTableIfExists('product_entitlements');
}
