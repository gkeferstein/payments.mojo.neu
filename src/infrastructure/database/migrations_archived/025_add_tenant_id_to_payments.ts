/**
 * Migration: Add tenant_id to payments table
 *
 * Adds tenant_id foreign key to payments table for multi-tenant support
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('payments', (table) => {
    // Add tenant_id foreign key
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');

    // Add index for tenant_id
    table.index('tenant_id', 'idx_payments_tenant_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('payments', (table) => {
    table.dropIndex('idx_payments_tenant_id');
    table.dropColumn('tenant_id');
  });
}
