/**
 * Migration: Add is_demo flag to orders, customers, and payments tables
 *
 * This flag marks data as demo/sample data that is automatically created
 * during the onboarding process. Demo data helps new users understand
 * the system before connecting their real payment provider.
 *
 * Demo data lifecycle:
 * - Created when tenant is first created (status: PENDING or ONBOARDING)
 * - Displayed with clear "Demo Data" indicators in the UI
 * - Automatically deleted when tenant transitions to ACTIVE status
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add is_demo flag to orders table
  await knex.schema.alterTable('orders', (table) => {
    table.boolean('is_demo').notNullable().defaultTo(false);
    table.index('is_demo', 'idx_orders_is_demo');
  });

  // Add is_demo flag to customers table
  await knex.schema.alterTable('customers', (table) => {
    table.boolean('is_demo').notNullable().defaultTo(false);
    table.index('is_demo', 'idx_customers_is_demo');
  });

  // Add is_demo flag to payments table
  await knex.schema.alterTable('payments', (table) => {
    table.boolean('is_demo').notNullable().defaultTo(false);
    table.index('is_demo', 'idx_payments_is_demo');
  });

  // Add demo_data_created flag to tenants table
  // Tracks whether demo data has been generated for this tenant
  await knex.schema.alterTable('tenants', (table) => {
    table.boolean('demo_data_created').notNullable().defaultTo(false);
    table.timestamp('demo_data_created_at').nullable();
    table.timestamp('demo_data_cleared_at').nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  // Remove from orders
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('is_demo', 'idx_orders_is_demo');
    table.dropColumn('is_demo');
  });

  // Remove from customers
  await knex.schema.alterTable('customers', (table) => {
    table.dropIndex('is_demo', 'idx_customers_is_demo');
    table.dropColumn('is_demo');
  });

  // Remove from payments
  await knex.schema.alterTable('payments', (table) => {
    table.dropIndex('is_demo', 'idx_payments_is_demo');
    table.dropColumn('is_demo');
  });

  // Remove from tenants
  await knex.schema.alterTable('tenants', (table) => {
    table.dropColumn('demo_data_created');
    table.dropColumn('demo_data_created_at');
    table.dropColumn('demo_data_cleared_at');
  });
}

