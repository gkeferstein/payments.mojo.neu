/**
 * Migration: Extend order_items table for products
 *
 * Adds product_id reference to link order items to products
 * This enables automatic entitlement creation based on purchased products
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('order_items', (table) => {
    // Product reference
    table.uuid('product_id').references('id').inTable('products').onDelete('SET NULL');

    // Index
    table.index('product_id', 'idx_order_items_product_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('order_items', (table) => {
    table.dropIndex('idx_order_items_product_id');
    table.dropColumn('product_id');
  });
}
