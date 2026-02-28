/**
 * Migration: Add is_readonly flag to orders table
 *
 * Marks orders as read-only when they are imported from external systems
 * (e.g. WooCommerce) and should not be manually edited
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    table.boolean('is_readonly').notNullable().defaultTo(false);
    table.index('is_readonly', 'idx_orders_is_readonly');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('idx_orders_is_readonly');
    table.dropColumn('is_readonly');
  });
}

