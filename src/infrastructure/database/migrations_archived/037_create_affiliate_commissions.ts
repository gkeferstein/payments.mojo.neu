/**
 * Migration: Create affiliate_commissions table and extend orders table
 *
 * Creates the affiliate commission tracking system:
 * - affiliate_commissions table for storing calculated commissions
 * - Extends orders table with affiliate_account_id
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add affiliate_account_id to orders table
  await knex.schema.alterTable('orders', (table) => {
    table.uuid('affiliate_account_id').nullable();
    table.index('affiliate_account_id', 'idx_orders_affiliate_account_id');
  });

  // Create affiliate_commissions table
  await knex.schema.createTable('affiliate_commissions', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Order reference
    table.uuid('order_id').notNullable().references('id').inTable('orders').onDelete('CASCADE');

    // Affiliate and customer references (Account IDs from kontakte.mojo)
    table.uuid('affiliate_account_id').notNullable();
    table.uuid('customer_account_id').nullable();

    // Tenant reference
    table.uuid('tenant_id').nullable();

    // Financial data
    table.decimal('net_amount', 12, 2).notNullable(); // Netto-Bestellwert
    table.decimal('commission_rate', 5, 4).notNullable(); // 0.2000 = 20%, 0.1000 = 10%
    table.decimal('commission_amount', 12, 2).notNullable(); // Berechnete Provision
    table.string('currency', 3).notNullable().defaultTo('EUR');

    // Tracking flags
    table.boolean('is_first_order').notNullable().defaultTo(false);

    // Commission status
    table
      .enum('status', ['pending', 'approved', 'paid', 'cancelled'])
      .notNullable()
      .defaultTo('pending');

    // Payout tracking
    table.string('stripe_transfer_id', 255).nullable();
    table.timestamp('paid_at').nullable();

    // Attribution tracking - when did the affiliate relationship start
    table.timestamp('attribution_expires_at').nullable(); // 3 years from first order

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('order_id', 'idx_affiliate_commissions_order_id');
    table.index('affiliate_account_id', 'idx_affiliate_commissions_affiliate');
    table.index('customer_account_id', 'idx_affiliate_commissions_customer');
    table.index('tenant_id', 'idx_affiliate_commissions_tenant');
    table.index('status', 'idx_affiliate_commissions_status');
    table.index('created_at', 'idx_affiliate_commissions_created_at');
    table.index(['affiliate_account_id', 'customer_account_id'], 'idx_affiliate_customer_pair');
    table.index(['affiliate_account_id', 'status'], 'idx_affiliate_status');

    // Unique constraint: one commission per order
    table.unique(['order_id'], 'uq_affiliate_commissions_order_id');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_affiliate_commissions_updated_at
    BEFORE UPDATE ON affiliate_commissions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);

  // Create affiliate_customer_tracking table for 3-year attribution
  await knex.schema.createTable('affiliate_customer_tracking', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    table.uuid('affiliate_account_id').notNullable();
    table.uuid('customer_account_id').notNullable();
    table.uuid('tenant_id').nullable();

    // First order tracking
    table
      .uuid('first_order_id')
      .notNullable()
      .references('id')
      .inTable('orders')
      .onDelete('CASCADE');
    table.timestamp('first_order_at').notNullable();

    // Attribution period (3 years from first order)
    table.timestamp('attribution_expires_at').notNullable();

    // Status
    table.boolean('is_active').notNullable().defaultTo(true);

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('affiliate_account_id', 'idx_tracking_affiliate');
    table.index('customer_account_id', 'idx_tracking_customer');
    table.index('tenant_id', 'idx_tracking_tenant');
    table.index('attribution_expires_at', 'idx_tracking_expires');
    table.index(['affiliate_account_id', 'customer_account_id'], 'idx_tracking_pair');

    // Unique constraint: one tracking entry per affiliate-customer pair per tenant
    table.unique(
      ['tenant_id', 'affiliate_account_id', 'customer_account_id'],
      'uq_affiliate_customer_tracking'
    );
  });

  // Create trigger for affiliate_customer_tracking
  await knex.raw(`
    CREATE TRIGGER update_affiliate_customer_tracking_updated_at
    BEFORE UPDATE ON affiliate_customer_tracking
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Drop triggers
  await knex.raw(
    'DROP TRIGGER IF EXISTS update_affiliate_customer_tracking_updated_at ON affiliate_customer_tracking'
  );
  await knex.raw(
    'DROP TRIGGER IF EXISTS update_affiliate_commissions_updated_at ON affiliate_commissions'
  );

  // Drop tables
  await knex.schema.dropTableIfExists('affiliate_customer_tracking');
  await knex.schema.dropTableIfExists('affiliate_commissions');

  // Remove affiliate_account_id from orders
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('affiliate_account_id', 'idx_orders_affiliate_account_id');
    table.dropColumn('affiliate_account_id');
  });
}
