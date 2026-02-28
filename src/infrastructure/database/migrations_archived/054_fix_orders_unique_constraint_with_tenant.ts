/**
 * Migration: Fix orders unique constraint to include tenant_id
 *
 * Problem: The current unique constraint on (source, source_order_id) prevents
 * different tenants from having orders with the same source + source_order_id.
 * This causes race conditions and prevents proper multi-tenancy.
 *
 * Solution: Replace the constraint with (source, source_order_id, tenant_id).
 * For NULL tenant_id values, we use a partial unique index to handle them correctly.
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Drop the old unique constraint
  await knex.schema.alterTable('orders', (table) => {
    table.dropUnique(['source', 'source_order_id'], 'uq_orders_source_order_id');
  });

  // Create a partial unique index for orders with tenant_id
  // This ensures (source, source_order_id, tenant_id) is unique when tenant_id is NOT NULL
  await knex.raw(`
    CREATE UNIQUE INDEX uq_orders_source_order_id_tenant
    ON orders (source, source_order_id, tenant_id)
    WHERE tenant_id IS NOT NULL;
  `);

  // Create a separate partial unique index for orders without tenant_id
  // This ensures (source, source_order_id) is unique when tenant_id IS NULL
  // This handles system orders or orders created before tenant assignment
  await knex.raw(`
    CREATE UNIQUE INDEX uq_orders_source_order_id_no_tenant
    ON orders (source, source_order_id)
    WHERE tenant_id IS NULL;
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Drop the new indexes
  await knex.raw('DROP INDEX IF EXISTS uq_orders_source_order_id_tenant');
  await knex.raw('DROP INDEX IF EXISTS uq_orders_source_order_id_no_tenant');

  // Restore the old unique constraint
  await knex.schema.alterTable('orders', (table) => {
    table.unique(['source', 'source_order_id'], 'uq_orders_source_order_id');
  });
}

