/**
 * Migration: Extend payments table for Stripe Connect
 *
 * Adds fields required for Stripe Connect Destination Charges:
 * - platform_fee_amount
 * - processor_fee_amount
 * - net_amount_to_tenant
 * - stripe_payment_intent_id
 * Also adds 'disputed' status to payment status enum
 */

import { Knex } from 'knex';
import { logger } from '../../logging/logger';

export async function up(knex: Knex): Promise<void> {
  // Check if payments table exists first
  const hasPaymentsTable = await knex.schema.hasTable('payments');
  if (!hasPaymentsTable) {
    logger.warn('Payments table does not exist. Skipping migration 027.');
    return;
  }

  // First, check if payments_status_enum exists and add 'disputed' if it does
  const enumCheckResult = await knex.raw(`
    SELECT EXISTS (
      SELECT 1 FROM pg_type WHERE typname = 'payments_status_enum'
    ) as enum_exists;
  `);

  const enumExists = enumCheckResult.rows && enumCheckResult.rows[0]?.enum_exists === true;

  if (enumExists) {
    // Add 'disputed' to the payment status enum only if it doesn't already exist
    await knex.raw(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_enum 
          WHERE enumlabel = 'disputed' 
          AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'payments_status_enum')
        ) THEN
          ALTER TYPE payments_status_enum ADD VALUE 'disputed';
        END IF;
      END $$;
    `);
  }

  // Then alter the payments table
  await knex.schema.alterTable('payments', (table) => {
    // Add Stripe Connect specific fields
    table.decimal('platform_fee_amount', 12, 2).defaultTo(0);
    table.decimal('processor_fee_amount', 12, 2).defaultTo(0);
    table.decimal('net_amount_to_tenant', 12, 2);

    // Add stripe_payment_intent_id (separate from provider_reference for clarity)
    table.string('stripe_payment_intent_id', 255);

    // Add index for stripe_payment_intent_id
    table.index('stripe_payment_intent_id', 'idx_payments_stripe_payment_intent_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('payments', (table) => {
    table.dropIndex('idx_payments_stripe_payment_intent_id');
    table.dropColumn('platform_fee_amount');
    table.dropColumn('processor_fee_amount');
    table.dropColumn('net_amount_to_tenant');
    table.dropColumn('stripe_payment_intent_id');
  });

  // Note: We cannot remove 'disputed' from the enum in PostgreSQL easily
  // This would require recreating the enum, which is complex
  // In practice, leaving it is fine as it doesn't cause issues
}
