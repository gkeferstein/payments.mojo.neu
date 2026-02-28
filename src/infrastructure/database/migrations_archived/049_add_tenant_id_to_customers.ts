/**
 * Migration: Add tenant_id to customers table
 *
 * Enables tenant isolation for customers.
 * Each customer belongs to exactly one tenant.
 * Unique constraint on (tenant_id, email) ensures no duplicate emails per tenant.
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add tenant_id column
  await knex.schema.alterTable('customers', (table) => {
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');
  });

  // Create unique index on (tenant_id, email) for tenant-isolated lookups
  // Note: We use a partial index to allow null tenant_id for legacy customers
  await knex.raw(`
    CREATE UNIQUE INDEX idx_customers_tenant_email 
    ON customers(tenant_id, email) 
    WHERE tenant_id IS NOT NULL
  `);

  // Create index for tenant_id for faster queries
  await knex.schema.alterTable('customers', (table) => {
    table.index('tenant_id', 'idx_customers_tenant_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS idx_customers_tenant_email');

  await knex.schema.alterTable('customers', (table) => {
    table.dropIndex('idx_customers_tenant_id');
    table.dropColumn('tenant_id');
  });
}

