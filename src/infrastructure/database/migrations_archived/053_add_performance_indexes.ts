/**
 * Migration: Add performance indexes
 *
 * Adds composite indexes for common query patterns to improve performance.
 * These indexes optimize queries that filter by tenant_id combined with
 * other frequently used columns (status, created_at, customer_id).
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Orders table: Composite indexes for common query patterns
  await knex.schema.alterTable('orders', (table) => {
    // For queries: WHERE tenant_id = ? AND status = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'status', 'created_at'], 'idx_orders_tenant_status_created');
    
    // For queries: WHERE tenant_id = ? AND customer_id = ?
    table.index(['tenant_id', 'customer_id'], 'idx_orders_tenant_customer');
    
    // For queries: WHERE tenant_id = ? ORDER BY created_at DESC (most common)
    table.index(['tenant_id', 'created_at'], 'idx_orders_tenant_created');
  });

  // Invoices table: Composite indexes
  await knex.schema.alterTable('invoices', (table) => {
    // For queries: WHERE tenant_id = ? AND status = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'status', 'created_at'], 'idx_invoices_tenant_status_created');
    
    // For queries: WHERE tenant_id = ? AND order_id = ?
    table.index(['tenant_id', 'order_id'], 'idx_invoices_tenant_order');
    
    // For queries: WHERE tenant_id = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'created_at'], 'idx_invoices_tenant_created');
    
    // For queries: WHERE tenant_id = ? AND issued_at BETWEEN ? AND ?
    table.index(['tenant_id', 'issued_at'], 'idx_invoices_tenant_issued');
  });

  // Payments table: Composite indexes
  await knex.schema.alterTable('payments', (table) => {
    // For queries: WHERE tenant_id = ? AND status = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'status', 'created_at'], 'idx_payments_tenant_status_created');
    
    // For queries: WHERE tenant_id = ? AND order_id = ?
    table.index(['tenant_id', 'order_id'], 'idx_payments_tenant_order');
    
    // For queries: WHERE tenant_id = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'created_at'], 'idx_payments_tenant_created');
  });

  // Customers table: Composite indexes
  await knex.schema.alterTable('customers', (table) => {
    // For queries: WHERE tenant_id = ? ORDER BY created_at DESC
    table.index(['tenant_id', 'created_at'], 'idx_customers_tenant_created');
    
    // For queries: WHERE tenant_id = ? AND email LIKE ?
    // Note: Partial index on email search might be better, but this helps with general queries
    table.index(['tenant_id', 'email'], 'idx_customers_tenant_email_lookup');
  });

  // Order items table: Index for order_id lookups (already exists but ensure it's optimized)
  // Note: order_id is already indexed via foreign key, but we add tenant_id composite for tenant-scoped queries
  const hasOrderItemsTenantId = await knex.schema.hasColumn('order_items', 'tenant_id');
  if (hasOrderItemsTenantId) {
    await knex.schema.alterTable('order_items', (table) => {
      table.index(['tenant_id', 'order_id'], 'idx_order_items_tenant_order');
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  // Drop indexes in reverse order
  await knex.schema.alterTable('order_items', (table) => {
    table.dropIndex('idx_order_items_tenant_order');
  });

  await knex.schema.alterTable('customers', (table) => {
    table.dropIndex('idx_customers_tenant_email_lookup');
    table.dropIndex('idx_customers_tenant_created');
  });

  await knex.schema.alterTable('payments', (table) => {
    table.dropIndex('idx_payments_tenant_created');
    table.dropIndex('idx_payments_tenant_order');
    table.dropIndex('idx_payments_tenant_status_created');
  });

  await knex.schema.alterTable('invoices', (table) => {
    table.dropIndex('idx_invoices_tenant_issued');
    table.dropIndex('idx_invoices_tenant_created');
    table.dropIndex('idx_invoices_tenant_order');
    table.dropIndex('idx_invoices_tenant_status_created');
  });

  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('idx_orders_tenant_created');
    table.dropIndex('idx_orders_tenant_customer');
    table.dropIndex('idx_orders_tenant_status_created');
  });
}

