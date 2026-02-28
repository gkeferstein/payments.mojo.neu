/**
 * Migration: Add tenant_id to invoices table
 *
 * Adds tenant_id foreign key to invoices table for multi-tenant support
 * Also adds tax_breakdown field
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('invoices', (table) => {
    // Add tenant_id foreign key
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');

    // Add tax_breakdown (JSONB for flexible tax structure)
    table.jsonb('tax_breakdown').defaultTo('{}');

    // Add index for tenant_id
    table.index('tenant_id', 'idx_invoices_tenant_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('invoices', (table) => {
    table.dropIndex('idx_invoices_tenant_id');
    table.dropColumn('tenant_id');
    table.dropColumn('tax_breakdown');
  });
}
