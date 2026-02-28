/**
 * Migration: Add stripe_connected_account_id to payments table
 *
 * Adds field to track which Stripe Connect account received the payment.
 * This is needed for Terminal payments with Stripe Connect where we need
 * to track the destination account for reconciliation.
 */

import { Knex } from 'knex';
import { logger } from '../../logging/logger';

export async function up(knex: Knex): Promise<void> {
  // Check if payments table exists
  const hasPaymentsTable = await knex.schema.hasTable('payments');
  if (!hasPaymentsTable) {
    logger.warn('Payments table does not exist. Skipping migration 045.');
    return;
  }

  // Check if column already exists
  const hasColumn = await knex.schema.hasColumn('payments', 'stripe_connected_account_id');
  if (hasColumn) {
    logger.info('Column stripe_connected_account_id already exists. Skipping migration 045.');
    return;
  }

  await knex.schema.alterTable('payments', (table) => {
    // Stripe Connect account ID (acct_...) that received the payment
    table.string('stripe_connected_account_id', 255);

    // Add index for querying payments by connected account
    table.index('stripe_connected_account_id', 'idx_payments_stripe_connected_account_id');
  });

  logger.info('Added stripe_connected_account_id to payments table');
}

export async function down(knex: Knex): Promise<void> {
  const hasPaymentsTable = await knex.schema.hasTable('payments');
  if (!hasPaymentsTable) {
    return;
  }

  const hasColumn = await knex.schema.hasColumn('payments', 'stripe_connected_account_id');
  if (!hasColumn) {
    return;
  }

  await knex.schema.alterTable('payments', (table) => {
    table.dropIndex('stripe_connected_account_id', 'idx_payments_stripe_connected_account_id');
    table.dropColumn('stripe_connected_account_id');
  });
}

