/**
 * Migration: Initial Schema (Consolidated)
 *
 * This is the consolidated initial schema for payments.mojo.
 * All previous migrations have been merged into this single file.
 * Includes: help_audit_logs table for AI help compliance.
 *
 * Key changes from legacy schema:
 * - tenant_id is NOT NULL in all core tables (orders, payments, invoices, customers)
 * - tenant_id added to order_items and all history tables
 * - Removed redundant columns (external_order_id, order_channel)
 * - Added invoice_number_configs for tenant-specific invoice numbering
 * - Removed partial indexes for NULL tenant_id
 * 
 * KISS: Alle IDs verwenden jetzt CUIDs (strings) statt UUIDs - konsistent mit auth.mojo
 * - tenants.id: string (CUID von auth.mojo) ✅
 * - customers.id: string (CUID) statt uuid
 * - orders.id: string (CUID) statt uuid
 * - payments.id: string (CUID) statt uuid
 * - invoices.id: string (CUID) statt uuid
 * - etc.
 *
 * @version 2.0.0 - CUID Migration
 * @date 2026-01-10
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // ============================================
  // HELPER FUNCTIONS
  // ============================================

  // Create the update_updated_at_column function
  await knex.raw(`
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ language 'plpgsql';
  `);

  // ============================================
  // PHASE 1: TENANTS (Core Entity)
  // ============================================

  await knex.schema.createTable('tenants', (table) => {
    // KISS: Verwende auth.mojo Tenant-IDs (CUIDs) direkt - keine UUIDs mehr
    table.string('id', 255).primary(); // CUID von auth.mojo
    table.string('name', 255).notNullable();
    table.string('slug', 255).notNullable().unique();
    table.string('clerk_org_id', 255).unique();
    table.boolean('is_personal').notNullable().defaultTo(false);
    table.string('stripe_connected_account_id', 255).unique();
    table.decimal('platform_fee_percent', 5, 2).notNullable().defaultTo(3.9);
    table.string('status', 20).notNullable().defaultTo('pending');

    // Company information
    table.string('company_name', 255);
    table.string('company_legal_form', 100);
    table.string('company_address_line1', 255);
    table.string('company_address_line2', 255);
    table.string('company_city', 100);
    table.string('company_postal_code', 20);
    table.string('company_country', 2).defaultTo('DE');
    table.string('company_vat_number', 50);
    table.string('company_tax_id', 50);
    table.string('company_email', 255);
    table.string('company_phone', 50);
    table.string('company_website', 255);
    table.string('company_bank_name', 255);
    table.string('company_iban', 34);
    table.string('company_bic', 11);
    table.string('company_register_court', 255);
    table.string('company_register_number', 100);
    table.string('company_managing_director', 255);

    // Demo data tracking
    table.boolean('demo_data_created').notNullable().defaultTo(false);
    table.timestamp('demo_data_created_at');

    // Metadata and timestamps
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('status', 'idx_tenants_status');
    table.index('clerk_org_id', 'idx_tenants_clerk_org_id');
    table.index('stripe_connected_account_id', 'idx_tenants_stripe_account_id');
    table.index('company_vat_number', 'idx_tenants_vat_number');
    table.index('created_at', 'idx_tenants_created_at');
  });

  await knex.raw(`
    CREATE TRIGGER update_tenants_updated_at
    BEFORE UPDATE ON tenants
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 2: CUSTOMERS
  // ============================================

  await knex.schema.createTable('customers', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('email', 255).notNullable();
    table.string('name', 255);
    table.string('first_name', 255);
    table.string('last_name', 255);
    table.string('phone', 50);
    table.string('company', 255);
    table.string('company_tax_id', 100);
    table.string('vat_number', 100);
    table.string('address_line1', 255);
    table.string('address_line2', 255);
    table.string('city', 100);
    table.string('postal_code', 20);
    table.string('country', 2);

    // GDPR/Anonymization
    table.boolean('anonymized').notNullable().defaultTo(false);
    table.timestamp('anonymized_at');
    table.string('anonymization_reason', 255);
    table.string('anonymization_request_id', 255);

    // Demo data flag
    table.boolean('is_demo').notNullable().defaultTo(false);

    // Metadata and timestamps
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_customers_tenant_id');
    table.index('email', 'idx_customers_email');
    table.index('company', 'idx_customers_company');
    table.index('vat_number', 'idx_customers_vat_number');
    table.index('is_demo', 'idx_customers_is_demo');
    table.index('created_at', 'idx_customers_created_at');
    table.index(['tenant_id', 'created_at'], 'idx_customers_tenant_created');
    table.index(['tenant_id', 'email'], 'idx_customers_tenant_email');

    // Unique constraint: email unique per tenant
    table.unique(['tenant_id', 'email'], 'uq_customers_tenant_email');
  });

  await knex.raw(`
    CREATE TRIGGER update_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 3: PRODUCTS
  // ============================================

  await knex.schema.createTable('products', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE'); // NULL for global products
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('sku', 255);
    table.string('stripe_product_id', 255);
    table.string('stripe_price_id', 255);
    table.string('product_type', 20).notNullable().defaultTo('one_time');
    table.string('product_category', 20).notNullable().defaultTo('physical');
    table.string('billing_interval', 20);
    table.decimal('price', 12, 2).notNullable().defaultTo(0);
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.string('status', 20).notNullable().defaultTo('draft');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_products_tenant_id');
    table.index('status', 'idx_products_status');
    table.index('product_type', 'idx_products_product_type');
    table.index('product_category', 'idx_products_product_category');
    table.index('stripe_product_id', 'idx_products_stripe_product_id');
    table.index('sku', 'idx_products_sku');
    table.index('created_at', 'idx_products_created_at');
    table.unique(['tenant_id', 'sku'], 'uq_products_tenant_sku');
  });

  await knex.raw(`
    CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 4: ORDERS
  // ============================================

  await knex.schema.createTable('orders', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('customer_id', 255).references('id').inTable('customers').onDelete('SET NULL');
    table.string('source', 50).notNullable();
    table.string('source_order_id', 255).notNullable();
    table.string('status', 20).notNullable().defaultTo('pending');
    table.string('order_type', 30).notNullable().defaultTo('one_time');
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.decimal('subtotal', 12, 2).notNullable().defaultTo(0);
    table.decimal('tax_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('shipping_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('discount_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('grand_total', 12, 2).notNullable().defaultTo(0);
    table.jsonb('totals').defaultTo('{}');

    // Affiliate tracking
    table.string('affiliate_account_id', 255);

    // Flags
    table.boolean('is_readonly').notNullable().defaultTo(false);
    table.boolean('is_demo').notNullable().defaultTo(false);

    // Metadata and timestamps
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_orders_tenant_id');
    table.index('customer_id', 'idx_orders_customer_id');
    table.index('source', 'idx_orders_source');
    table.index('status', 'idx_orders_status');
    table.index('affiliate_account_id', 'idx_orders_affiliate_account_id');
    table.index('is_readonly', 'idx_orders_is_readonly');
    table.index('is_demo', 'idx_orders_is_demo');
    table.index('created_at', 'idx_orders_created_at');
    table.index(['tenant_id', 'status', 'created_at'], 'idx_orders_tenant_status_created');
    table.index(['tenant_id', 'customer_id'], 'idx_orders_tenant_customer');
    table.index(['tenant_id', 'created_at'], 'idx_orders_tenant_created');
  });

  // Unique constraint: source + source_order_id per tenant
  await knex.raw(`
    CREATE UNIQUE INDEX uq_orders_source_order_id_tenant
    ON orders (tenant_id, source, source_order_id);
  `);

  await knex.raw(`
    CREATE TRIGGER update_orders_updated_at
    BEFORE UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 5: ORDER ITEMS
  // ============================================

  await knex.schema.createTable('order_items', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.string('product_id', 255).references('id').inTable('products').onDelete('SET NULL');
    table.string('name', 500).notNullable();
    table.string('sku', 255);
    table.text('description');
    table.integer('quantity').notNullable().defaultTo(1);
    table.decimal('unit_price', 12, 2).notNullable().defaultTo(0);
    table.decimal('total_price', 12, 2).notNullable().defaultTo(0);
    table.decimal('tax_rate', 5, 4).notNullable().defaultTo(0);
    table.decimal('tax_amount', 12, 2).notNullable().defaultTo(0);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_order_items_tenant_id');
    table.index('order_id', 'idx_order_items_order_id');
    table.index('product_id', 'idx_order_items_product_id');
    table.index('sku', 'idx_order_items_sku');
    table.index(['tenant_id', 'order_id'], 'idx_order_items_tenant_order');
  });

  await knex.raw(`
    CREATE TRIGGER update_order_items_updated_at
    BEFORE UPDATE ON order_items
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 6: PAYMENTS
  // ============================================

  await knex.schema.createTable('payments', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.string('provider', 50).notNullable();
    table.string('provider_reference', 255);
    table.string('payment_method', 100);
    table.string('status', 20).notNullable().defaultTo('pending');
    table.decimal('amount', 12, 2).notNullable();
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.decimal('refunded_amount', 12, 2).defaultTo(0);

    // Stripe Connect fields
    table.string('stripe_payment_intent_id', 255);
    table.string('stripe_connected_account_id', 255);
    table.decimal('platform_fee_amount', 12, 2);
    table.decimal('processor_fee_amount', 12, 2);
    table.decimal('net_amount_to_tenant', 12, 2);

    // Error info
    table.text('failure_message');
    table.string('failure_code', 100);

    // Redirect URLs
    table.text('redirect_url');
    table.text('success_url');
    table.text('cancel_url');

    // Demo flag
    table.boolean('is_demo').notNullable().defaultTo(false);

    // Metadata and timestamps
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('completed_at');

    // Indexes
    table.index('tenant_id', 'idx_payments_tenant_id');
    table.index('order_id', 'idx_payments_order_id');
    table.index('provider', 'idx_payments_provider');
    table.index('provider_reference', 'idx_payments_provider_reference');
    table.index('status', 'idx_payments_status');
    table.index('is_demo', 'idx_payments_is_demo');
    table.index('created_at', 'idx_payments_created_at');
    table.index(['tenant_id', 'status', 'created_at'], 'idx_payments_tenant_status_created');
    table.index(['tenant_id', 'order_id'], 'idx_payments_tenant_order');
    table.index(['tenant_id', 'created_at'], 'idx_payments_tenant_created');
  });

  await knex.raw(`
    CREATE TRIGGER update_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 7: INVOICES
  // ============================================

  await knex.schema.createTable('invoices', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.string('invoice_number', 100).unique();
    table.string('type', 20).notNullable().defaultTo('standard');
    table.string('status', 20).notNullable().defaultTo('draft');
    table.string('original_invoice_id', 255).references('id').inTable('invoices').onDelete('SET NULL');
    table.jsonb('customer_snapshot').defaultTo('{}');
    table.jsonb('invoice_items').defaultTo('[]');
    table.jsonb('tax_breakdown').defaultTo('{}');
    table.decimal('subtotal', 12, 2).notNullable().defaultTo(0);
    table.decimal('tax_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('shipping_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('discount_total', 12, 2).notNullable().defaultTo(0);
    table.decimal('grand_total', 12, 2).notNullable().defaultTo(0);
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.timestamp('issued_at');
    table.timestamp('paid_at');
    table.string('pdf_path', 500);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_invoices_tenant_id');
    table.index('order_id', 'idx_invoices_order_id');
    table.index('invoice_number', 'idx_invoices_invoice_number');
    table.index('status', 'idx_invoices_status');
    table.index('type', 'idx_invoices_type');
    table.index('original_invoice_id', 'idx_invoices_original_invoice_id');
    table.index('created_at', 'idx_invoices_created_at');
    table.index('issued_at', 'idx_invoices_issued_at');
    table.index(['tenant_id', 'status', 'created_at'], 'idx_invoices_tenant_status_created');
    table.index(['tenant_id', 'order_id'], 'idx_invoices_tenant_order');
    table.index(['tenant_id', 'created_at'], 'idx_invoices_tenant_created');
    table.index(['tenant_id', 'issued_at'], 'idx_invoices_tenant_issued');
  });

  await knex.raw(`
    CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 8: INVOICE NUMBER CONFIGS (NEW)
  // ============================================

  await knex.schema.createTable('invoice_number_configs', (table) => {
    table.string('tenant_id', 255).primary().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('prefix', 20).notNullable().defaultTo('INV');
    table.string('format', 50).notNullable().defaultTo('{prefix}-{year}-{number}');
    table.integer('number_padding').notNullable().defaultTo(5);
    table.integer('current_year').notNullable();
    table.integer('current_number').notNullable().defaultTo(0);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    CREATE TRIGGER update_invoice_number_configs_updated_at
    BEFORE UPDATE ON invoice_number_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 9: HISTORY TABLES (with tenant_id)
  // ============================================

  // Order Status History
  await knex.schema.createTable('order_status_history', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.string('old_status', 50);
    table.string('new_status', 50).notNullable();
    table.string('changed_by', 255);
    table.string('change_reason', 500);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_order_status_history_tenant_id');
    table.index('order_id', 'idx_order_status_history_order_id');
    table.index('changed_at', 'idx_order_status_history_changed_at');
    table.index('new_status', 'idx_order_status_history_new_status');
  });

  // Payment Status History
  await knex.schema.createTable('payment_status_history', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('payment_id', 255).notNullable().references('id').inTable('payments').onDelete('CASCADE');
    table.string('old_status', 50);
    table.string('new_status', 50).notNullable();
    table.string('changed_by', 255);
    table.string('change_reason', 500);
    table.string('provider', 50);
    table.string('provider_reference', 255);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_payment_status_history_tenant_id');
    table.index('payment_id', 'idx_payment_status_history_payment_id');
    table.index('changed_at', 'idx_payment_status_history_changed_at');
    table.index('new_status', 'idx_payment_status_history_new_status');
    table.index('provider_reference', 'idx_payment_status_history_provider_ref');
  });

  // Invoice Status History
  await knex.schema.createTable('invoice_status_history', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('invoice_id', 255).notNullable().references('id').inTable('invoices').onDelete('CASCADE');
    table.string('old_status', 50);
    table.string('new_status', 50).notNullable();
    table.string('changed_by', 255);
    table.string('change_reason', 500);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_invoice_status_history_tenant_id');
    table.index('invoice_id', 'idx_invoice_status_history_invoice_id');
    table.index('changed_at', 'idx_invoice_status_history_changed_at');
    table.index('new_status', 'idx_invoice_status_history_new_status');
  });

  // Status change triggers
  // KISS: Trigger wurde entfernt - Status History wird jetzt explizit über Repositories erstellt
  // Grund: PostgreSQL kann keine CUIDs generieren, daher müssen wir die History-Einträge
  // über die Repositories erstellen, die createId() verwenden können
  // Die Trigger würden sonst fehlschlagen, da 'id' PRIMARY KEY ist und gesetzt werden muss
  
  // ✅ KRITISCH: Drop alte Trigger, falls sie existieren (von vorherigen Migrations)
  // Diese Trigger würden sonst versuchen, payment_status_history ohne ID einzufügen
  await knex.raw('DROP TRIGGER IF EXISTS log_payment_status_change_trigger ON payments');
  await knex.raw('DROP TRIGGER IF EXISTS log_order_status_change_trigger ON orders');
  await knex.raw('DROP TRIGGER IF EXISTS log_invoice_status_change_trigger ON invoices');
  await knex.raw('DROP FUNCTION IF EXISTS log_payment_status_change');
  await knex.raw('DROP FUNCTION IF EXISTS log_order_status_change');
  await knex.raw('DROP FUNCTION IF EXISTS log_invoice_status_change');

  // ============================================
  // PHASE 10: AUDIT LOG
  // ============================================

  await knex.schema.createTable('audit_log', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE'); // NULL for platform events
    table.string('entity_type', 50).notNullable();
    table.string('entity_id', 255);
    table.string('action', 50).notNullable();
    table.string('field_name', 100);
    table.text('old_value');
    table.text('new_value');
    table.string('changed_by', 255).notNullable();
    table.string('change_reason', 500);
    table.string('request_id', 100);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_audit_log_tenant_id');
    table.index('entity_type', 'idx_audit_log_entity_type');
    table.index('entity_id', 'idx_audit_log_entity_id');
    table.index(['entity_type', 'entity_id'], 'idx_audit_log_entity');
    table.index('action', 'idx_audit_log_action');
    table.index('changed_by', 'idx_audit_log_changed_by');
    table.index('changed_at', 'idx_audit_log_changed_at');
    table.index('request_id', 'idx_audit_log_request_id');
  });

  // ============================================
  // PHASE 11: LEDGER ENTRIES
  // ============================================

  await knex.schema.createTable('ledger_entries', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('payment_id', 255).references('id').inTable('payments').onDelete('SET NULL');
    table.string('order_id', 255).references('id').inTable('orders').onDelete('SET NULL');
    table.string('entry_type', 20).notNullable();
    table.decimal('gross_amount', 12, 2).notNullable();
    table.decimal('platform_fee_amount', 12, 2).notNullable().defaultTo(0);
    table.decimal('processor_fee_amount', 12, 2).notNullable().defaultTo(0);
    table.decimal('net_amount_to_tenant', 12, 2).notNullable();
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.string('status', 20).notNullable().defaultTo('pending');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('completed_at');

    table.index('tenant_id', 'idx_ledger_entries_tenant_id');
    table.index('payment_id', 'idx_ledger_entries_payment_id');
    table.index('order_id', 'idx_ledger_entries_order_id');
    table.index('entry_type', 'idx_ledger_entries_entry_type');
    table.index('status', 'idx_ledger_entries_status');
    table.index('created_at', 'idx_ledger_entries_created_at');
    table.index(['tenant_id', 'created_at'], 'idx_ledger_entries_tenant_created');
  });

  await knex.raw(`
    CREATE TRIGGER update_ledger_entries_updated_at
    BEFORE UPDATE ON ledger_entries
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 12: ENTITLEMENTS
  // ============================================

  await knex.schema.createTable('product_entitlements', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('product_id', 255).notNullable().references('id').inTable('products').onDelete('CASCADE');
    table.string('resource_type', 50).notNullable();
    table.string('resource_id', 255).notNullable();
    table.integer('duration_days');
    table.integer('quantity').defaultTo(1);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('product_id', 'idx_product_entitlements_product_id');
    table.index('resource_type', 'idx_product_entitlements_resource_type');
    table.index(['resource_type', 'resource_id'], 'idx_product_entitlements_resource');
    table.unique(['product_id', 'resource_type', 'resource_id'], 'uq_product_entitlements_resource');
  });

  await knex.raw(`
    CREATE TRIGGER update_product_entitlements_updated_at
    BEFORE UPDATE ON product_entitlements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('entitlements', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('user_id', 255).notNullable();
    table.string('order_id', 255).references('id').inTable('orders').onDelete('SET NULL');
    table.string('resource_type', 50).notNullable();
    table.string('resource_id', 255).notNullable();
    table.string('status', 20).notNullable().defaultTo('active');
    table.timestamp('starts_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('ends_at');
    table.string('source', 20).notNullable().defaultTo('order');
    table.string('source_ref', 255);
    table.integer('quantity').defaultTo(1);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_entitlements_tenant_id');
    table.index('user_id', 'idx_entitlements_user_id');
    table.index('order_id', 'idx_entitlements_order_id');
    table.index('status', 'idx_entitlements_status');
    table.index('resource_type', 'idx_entitlements_resource_type');
    table.index(['resource_type', 'resource_id'], 'idx_entitlements_resource');
    table.index(['tenant_id', 'user_id'], 'idx_entitlements_tenant_user');
    table.index(['tenant_id', 'user_id', 'status'], 'idx_entitlements_tenant_user_status');
    table.index('ends_at', 'idx_entitlements_ends_at');
    table.index('created_at', 'idx_entitlements_created_at');
    table.index(['tenant_id', 'user_id', 'resource_type', 'resource_id', 'status'], 'idx_entitlements_check');
  });

  await knex.raw(`
    CREATE TRIGGER update_entitlements_updated_at
    BEFORE UPDATE ON entitlements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 13: AFFILIATE SYSTEM
  // ============================================

  await knex.schema.createTable('affiliate_commissions', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.string('affiliate_account_id', 255).notNullable();
    table.string('customer_account_id', 255);
    table.decimal('net_amount', 12, 2).notNullable();
    table.decimal('commission_rate', 5, 4).notNullable();
    table.decimal('commission_amount', 12, 2).notNullable();
    table.string('currency', 3).notNullable().defaultTo('EUR');
    table.boolean('is_first_order').notNullable().defaultTo(false);
    table.string('status', 20).notNullable().defaultTo('pending');
    table.string('stripe_transfer_id', 255);
    table.timestamp('paid_at');
    table.timestamp('attribution_expires_at');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('order_id', 'idx_affiliate_commissions_order_id');
    table.index('tenant_id', 'idx_affiliate_commissions_tenant');
    table.index('affiliate_account_id', 'idx_affiliate_commissions_affiliate');
    table.index('customer_account_id', 'idx_affiliate_commissions_customer');
    table.index('status', 'idx_affiliate_commissions_status');
    table.index('created_at', 'idx_affiliate_commissions_created_at');
    table.index(['affiliate_account_id', 'customer_account_id'], 'idx_affiliate_customer_pair');
    table.index(['affiliate_account_id', 'status'], 'idx_affiliate_status');
    table.unique(['order_id'], 'uq_affiliate_commissions_order_id');
  });

  await knex.raw(`
    CREATE TRIGGER update_affiliate_commissions_updated_at
    BEFORE UPDATE ON affiliate_commissions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('affiliate_customer_tracking', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('affiliate_account_id', 255).notNullable();
    table.string('customer_account_id', 255).notNullable();
    table.string('first_order_id', 255).notNullable().references('id').inTable('orders').onDelete('CASCADE');
    table.timestamp('first_order_at').notNullable();
    table.timestamp('attribution_expires_at').notNullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_tracking_tenant');
    table.index('affiliate_account_id', 'idx_tracking_affiliate');
    table.index('customer_account_id', 'idx_tracking_customer');
    table.index('attribution_expires_at', 'idx_tracking_expires');
    table.index(['affiliate_account_id', 'customer_account_id'], 'idx_tracking_pair');
    table.unique(['tenant_id', 'affiliate_account_id', 'customer_account_id'], 'uq_affiliate_customer_tracking');
  });

  await knex.raw(`
    CREATE TRIGGER update_affiliate_customer_tracking_updated_at
    BEFORE UPDATE ON affiliate_customer_tracking
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 14: API KEYS AND AUTHENTICATION
  // ============================================

  await knex.schema.createTable('api_keys', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('key_hash', 64).notNullable().unique();
    table.string('key_prefix', 8).notNullable();
    table.string('channel', 50);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamp('expires_at');
    table.integer('usage_count').notNullable().defaultTo(0);
    table.timestamp('last_used_at');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('key_hash', 'idx_api_keys_key_hash');
    table.index('channel', 'idx_api_keys_channel');
    table.index('is_active', 'idx_api_keys_is_active');
    table.index('expires_at', 'idx_api_keys_expires_at');
  });

  await knex.raw(`
    CREATE TRIGGER update_api_keys_updated_at
    BEFORE UPDATE ON api_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('tenant_api_keys', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('name', 255).notNullable();
    table.string('key_hash', 255).notNullable();
    table.string('key_prefix', 20).notNullable();
    table.string('status', 20).notNullable().defaultTo('active');
    table.timestamp('last_used_at');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('revoked_at');

    table.index('tenant_id', 'idx_tenant_api_keys_tenant_id');
    table.index('key_hash', 'idx_tenant_api_keys_key_hash');
    table.index('status', 'idx_tenant_api_keys_status');
    table.index('created_at', 'idx_tenant_api_keys_created_at');
  });

  await knex.raw(`
    CREATE TRIGGER update_tenant_api_keys_updated_at
    BEFORE UPDATE ON tenant_api_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('sessions', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('session_id', 255).notNullable().unique();
    table.string('api_key_id', 255).notNullable();
    table.string('api_key_type', 50).notNullable();
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('role', 50).notNullable();
    table.string('ip_address', 45);
    table.string('user_agent', 500);
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('expires_at').notNullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('last_used_at').notNullable().defaultTo(knex.fn.now());

    table.index('session_id', 'idx_sessions_session_id');
    table.index('api_key_id', 'idx_sessions_api_key_id');
    table.index('tenant_id', 'idx_sessions_tenant_id');
    table.index('expires_at', 'idx_sessions_expires_at');
    table.index('last_used_at', 'idx_sessions_last_used_at');
  });

  await knex.raw(`
    CREATE TRIGGER update_sessions_updated_at
    BEFORE UPDATE ON sessions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 15: CONFIGURATION TABLES
  // ============================================

  await knex.schema.createTable('platform_configs', (table) => {
    table.string('key', 100).primary();
    table.text('value').notNullable();
    table.string('category', 50).notNullable();
    table.boolean('is_secret').notNullable().defaultTo(false);
    table.boolean('required').notNullable().defaultTo(false);
    table.string('label', 255).notNullable();
    table.text('hint');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('category', 'idx_platform_configs_category');
    table.index('required', 'idx_platform_configs_required');
  });

  await knex.raw(`
    CREATE TRIGGER update_platform_configs_updated_at
    BEFORE UPDATE ON platform_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('channel_configs', (table) => {
    table.string('channel', 50).primary();
    table.boolean('use_payment_hub').notNullable().defaultTo(false);
    table.boolean('shadow_mode').notNullable().defaultTo(true);
    table.boolean('callback_enabled').notNullable().defaultTo(false);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('tenant_channel_configs', (table) => {
    table.string('tenant_id', 255).notNullable().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('channel', 50).notNullable();
    table.boolean('enabled').notNullable().defaultTo(true);
    table.string('api_url', 500);
    table.string('consumer_key', 255);
    table.string('consumer_secret', 255);
    table.boolean('shadow_mode').notNullable().defaultTo(true);
    table.boolean('auto_sync').notNullable().defaultTo(false);
    table.integer('sync_interval_minutes').defaultTo(15);
    table.timestamp('last_sync_at');
    table.string('last_sync_status', 50);
    table.text('last_sync_error');
    table.jsonb('sync_stats').defaultTo('{}');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.primary(['tenant_id', 'channel']);
    table.index('tenant_id', 'idx_tenant_channel_configs_tenant_id');
    table.index('channel', 'idx_tenant_channel_configs_channel');
    table.index('enabled', 'idx_tenant_channel_configs_enabled');
  });

  await knex.raw(`
    CREATE TRIGGER update_tenant_channel_configs_updated_at
    BEFORE UPDATE ON tenant_channel_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 16: INVOICE TEMPLATES
  // ============================================

  await knex.schema.createTable('invoice_templates', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('name', 100).notNullable();
    table.text('description');
    table.text('html_content').notNullable();
    table.boolean('is_default').notNullable().defaultTo(false);
    table.string('type', 20).notNullable().defaultTo('standard');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_invoice_templates_tenant_id');
    table.index('name', 'idx_invoice_templates_name');
    table.index('type', 'idx_invoice_templates_type');
    table.index('is_default', 'idx_invoice_templates_is_default');
    table.index(['type', 'is_default'], 'idx_invoice_templates_type_default');
  });

  await knex.raw(`
    CREATE TRIGGER update_invoice_templates_updated_at
    BEFORE UPDATE ON invoice_templates
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 17: TAX AND DATEV
  // ============================================

  await knex.schema.createTable('tax_settings', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable().unique().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('business_type', 20).notNullable().defaultTo('freiberufler');
    table.boolean('is_heilberuf').notNullable().defaultTo(true);
    table.string('bundesland', 50);
    table.string('expenses_mode', 20).notNullable().defaultTo('percentage');
    table.decimal('expenses_percent', 5, 4).defaultTo(0.30);
    table.decimal('expenses_monthly', 12, 2);
    table.decimal('expenses_yearly', 12, 2);
    table.boolean('auto_reserve_enabled').notNullable().defaultTo(false);
    table.decimal('reserve_percent', 5, 4).defaultTo(0.20);
    table.decimal('current_reserve_balance', 12, 2).defaultTo(0);
    table.timestamp('first_tax_return_date');
    table.timestamp('last_vorauszahlung_date');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('tenant_id', 'idx_tax_settings_tenant_id');
  });

  await knex.raw(`
    CREATE TRIGGER update_tax_settings_updated_at
    BEFORE UPDATE ON tax_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('datev_configs', (table) => {
    table.string('tenant_id', 255).primary().references('id').inTable('tenants').onDelete('CASCADE');
    table.string('chart_of_accounts', 10).notNullable().defaultTo('SKR03');
    table.string('revenue_account_19', 10).notNullable().defaultTo('8400');
    table.string('revenue_account_7', 10).notNullable().defaultTo('8401');
    table.string('revenue_account_0', 10).notNullable().defaultTo('8402');
    table.string('tax_account_19', 10).notNullable().defaultTo('1776');
    table.string('tax_account_7', 10).notNullable().defaultTo('1777');
    table.string('bank_account', 10);
    table.boolean('enabled').notNullable().defaultTo(true);
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    CREATE TRIGGER update_datev_configs_updated_at
    BEFORE UPDATE ON datev_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // ============================================
  // PHASE 18: TECHNICAL TABLES
  // ============================================

  await knex.schema.createTable('idempotency_keys', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('key', 255).notNullable();
    table.string('endpoint', 500).notNullable();
    table.string('method', 10).notNullable();
    table.string('status', 20).notNullable().defaultTo('completed');
    table.integer('status_code');
    table.jsonb('response_body');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('expires_at').notNullable();

    table.unique(['tenant_id', 'key'], 'uq_idempotency_keys_tenant_key');
    table.index('key', 'idx_idempotency_keys_key');
    table.index('expires_at', 'idx_idempotency_keys_expires_at');
    table.index('tenant_id', 'idx_idempotency_keys_tenant_id');
  });

  await knex.schema.createTable('webhook_events', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).references('id').inTable('tenants').onDelete('CASCADE');
    table.string('event_id', 255).notNullable();
    table.string('provider', 50).notNullable();
    table.string('event_type', 100).notNullable();
    table.string('status', 20).notNullable().defaultTo('processed');
    table.jsonb('event_data').notNullable();
    table.text('error_message');
    table.integer('attempt_count').notNullable().defaultTo(1);
    table.timestamp('processed_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());

    table.unique(['tenant_id', 'event_id'], 'uq_webhook_events_tenant_event');
    table.index('event_id', 'idx_webhook_events_event_id');
    table.index('tenant_id', 'idx_webhook_events_tenant_id');
    table.index(['provider', 'event_type'], 'idx_webhook_events_provider_type');
    table.index('processed_at', 'idx_webhook_events_processed_at');
    table.index('status', 'idx_webhook_events_status');
  });

  await knex.schema.createTable('customer_clerk_mapping', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('customer_id', 255).notNullable().references('id').inTable('customers').onDelete('CASCADE');
    table.string('clerk_user_id', 255).notNullable().unique();
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    table.index('clerk_user_id', 'idx_customer_clerk_user_id');
    table.index('customer_id', 'idx_customer_clerk_customer_id');
    table.index(['customer_id', 'clerk_user_id'], 'idx_customer_clerk_pair');
  });

  await knex.raw(`
    CREATE TRIGGER update_customer_clerk_mapping_updated_at
    BEFORE UPDATE ON customer_clerk_mapping
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  await knex.schema.createTable('payment_providers', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('provider', 50).notNullable();
    table.string('name', 255).notNullable();
    table.text('description');
    table.boolean('enabled').notNullable().defaultTo(true);
    table.text('api_key');
    table.text('api_secret');
    table.text('webhook_secret');
    table.jsonb('config').defaultTo('{}');
    table.timestamp('last_test_at');
    table.string('last_test_status', 50);
    table.text('last_test_message');
    table.jsonb('metadata').defaultTo('{}');
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('deleted_at');

    table.index('provider', 'idx_payment_providers_provider');
    table.index('enabled', 'idx_payment_providers_enabled');
    table.index(['provider', 'enabled'], 'idx_payment_providers_provider_enabled');
    table.index('deleted_at', 'idx_payment_providers_deleted_at');
    table.unique(['provider', 'name'], 'uq_payment_providers_provider_name');
  });

  // ============================================
  // PHASE 19: HELP AUDIT LOGS (AI Help Compliance)
  // ============================================

  await knex.schema.createTable('help_audit_logs', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('tenant_id', 255).notNullable();
    table.string('user_id', 255);
    table.text('question').notNullable(); // Original question
    table.text('question_filtered').notNullable(); // After PII filtering
    table.text('answer_preview'); // First 500 chars of answer
    table.integer('tokens_used');
    table.string('model', 100).notNullable();
    table.string('confidence', 20).notNullable(); // 'high' | 'medium' | 'low'
    table.jsonb('data_queries'); // Array of data query types
    table.jsonb('api_actions'); // Array of API action types
    table.jsonb('pii_detected'); // Array of detected PII types
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());

    // Indexes for performance
    table.index(['tenant_id', 'created_at'], 'idx_help_audit_tenant_created');
    table.index(['user_id', 'created_at'], 'idx_help_audit_user_created');
    table.index('created_at', 'idx_help_audit_created_at'); // For cleanup jobs
  });

  // Insert default channel configs
  await knex('channel_configs').insert([
    { channel: 'woocommerce', use_payment_hub: false, shadow_mode: true, callback_enabled: false },
    { channel: 'pos', use_payment_hub: false, shadow_mode: true, callback_enabled: false },
    { channel: 'b2b', use_payment_hub: false, shadow_mode: true, callback_enabled: false },
  ]);
}

export async function down(knex: Knex): Promise<void> {
  // Drop all tables in reverse order
  await knex.schema.dropTableIfExists('help_audit_logs');
  await knex.schema.dropTableIfExists('payment_providers');
  await knex.schema.dropTableIfExists('customer_clerk_mapping');
  await knex.schema.dropTableIfExists('webhook_events');
  await knex.schema.dropTableIfExists('idempotency_keys');
  await knex.schema.dropTableIfExists('datev_configs');
  await knex.schema.dropTableIfExists('tax_settings');
  await knex.schema.dropTableIfExists('invoice_templates');
  await knex.schema.dropTableIfExists('tenant_channel_configs');
  await knex.schema.dropTableIfExists('channel_configs');
  await knex.schema.dropTableIfExists('platform_configs');
  await knex.schema.dropTableIfExists('sessions');
  await knex.schema.dropTableIfExists('tenant_api_keys');
  await knex.schema.dropTableIfExists('api_keys');
  await knex.schema.dropTableIfExists('affiliate_customer_tracking');
  await knex.schema.dropTableIfExists('affiliate_commissions');
  await knex.schema.dropTableIfExists('entitlements');
  await knex.schema.dropTableIfExists('product_entitlements');
  await knex.schema.dropTableIfExists('ledger_entries');
  await knex.schema.dropTableIfExists('audit_log');
  
  // Drop triggers before tables
  await knex.raw('DROP TRIGGER IF EXISTS log_invoice_status_change_trigger ON invoices');
  await knex.raw('DROP TRIGGER IF EXISTS log_payment_status_change_trigger ON payments');
  await knex.raw('DROP TRIGGER IF EXISTS log_order_status_change_trigger ON orders');
  await knex.raw('DROP FUNCTION IF EXISTS log_invoice_status_change');
  await knex.raw('DROP FUNCTION IF EXISTS log_payment_status_change');
  await knex.raw('DROP FUNCTION IF EXISTS log_order_status_change');
  
  await knex.schema.dropTableIfExists('invoice_status_history');
  await knex.schema.dropTableIfExists('payment_status_history');
  await knex.schema.dropTableIfExists('order_status_history');
  await knex.schema.dropTableIfExists('invoice_number_configs');
  await knex.schema.dropTableIfExists('invoices');
  await knex.schema.dropTableIfExists('payments');
  await knex.schema.dropTableIfExists('order_items');
  await knex.schema.dropTableIfExists('orders');
  await knex.schema.dropTableIfExists('products');
  await knex.schema.dropTableIfExists('customers');
  await knex.schema.dropTableIfExists('tenants');
  
  await knex.raw('DROP FUNCTION IF EXISTS update_updated_at_column');
}

