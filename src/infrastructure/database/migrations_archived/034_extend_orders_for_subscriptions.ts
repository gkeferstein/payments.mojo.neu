/**
 * Migration: Extend orders table for subscriptions
 *
 * Adds fields to support subscription orders:
 * - order_type: distinguishes one-time from subscription orders
 * - user_id: Clerk user ID for entitlement creation
 * - subscription_period_start/end: for subscription renewals
 * - stripe_subscription_id: link to Stripe subscription
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    // Order type
    table
      .enum('order_type', ['one_time', 'subscription', 'subscription_renewal'])
      .notNullable()
      .defaultTo('one_time');

    // User reference (Clerk user_id)
    table.string('user_id', 255);

    // Stripe subscription reference
    table.string('stripe_subscription_id', 255);

    // Subscription period (for renewal orders)
    table.timestamp('subscription_period_start');
    table.timestamp('subscription_period_end');

    // Indexes
    table.index('order_type', 'idx_orders_order_type');
    table.index('user_id', 'idx_orders_user_id');
    table.index('stripe_subscription_id', 'idx_orders_stripe_subscription_id');
    table.index(['tenant_id', 'user_id'], 'idx_orders_tenant_user');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex('idx_orders_order_type');
    table.dropIndex('idx_orders_user_id');
    table.dropIndex('idx_orders_stripe_subscription_id');
    table.dropIndex('idx_orders_tenant_user');

    table.dropColumn('order_type');
    table.dropColumn('user_id');
    table.dropColumn('stripe_subscription_id');
    table.dropColumn('subscription_period_start');
    table.dropColumn('subscription_period_end');
  });
}
