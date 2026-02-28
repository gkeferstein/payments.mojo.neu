/**
 * Migration: Add tenant_id to orders table
 *
 * Adds tenant_id foreign key to orders table for multi-tenant support
 * Also adds external_order_id and order_channel fields
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    // Add tenant_id foreign key
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');

    // Add external_order_id (e.g., WooCommerce order ID)
    table.string('external_order_id', 255);

    // Add order_channel (e.g., 'woocommerce', 'pos', 'manual')
    table.string('order_channel', 50);

    // Add index for tenant_id
    table.index('tenant_id', 'idx_orders_tenant_id');

    // Add index for external_order_id and order_channel
    table.index(['tenant_id', 'external_order_id'], 'idx_orders_tenant_external_id');
    table.index('order_channel', 'idx_orders_order_channel');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('idx_orders_tenant_id');
    table.dropIndex('idx_orders_tenant_external_id');
    table.dropIndex('idx_orders_order_channel');
    table.dropColumn('tenant_id');
    table.dropColumn('external_order_id');
    table.dropColumn('order_channel');
  });
}
