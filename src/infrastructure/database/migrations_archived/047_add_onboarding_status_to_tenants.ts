/**
 * Migration: Add 'onboarding' status to tenants table
 *
 * Extends the tenant status enum to include 'onboarding' status.
 * This status indicates a tenant has connected channels but not yet Stripe.
 *
 * Tenant Lifecycle:
 * - pending: Just created, no channels or Stripe
 * - onboarding: Channels connected, awaiting Stripe
 * - active: Stripe connected, can receive payments
 * - restricted: Account restricted
 */

import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Note: The status column is TEXT type, not ENUM, so we just need to 
  // update existing tenants that have channels but no Stripe to 'onboarding'
  
  // Check if tenant_channel_configs table exists
  const hasChannelConfigs = await knex.schema.hasTable('tenant_channel_configs');
  
  if (hasChannelConfigs) {
    // Find tenants with channel configs but no Stripe account and update to 'onboarding'
    await knex.raw(`
      UPDATE tenants 
      SET status = 'onboarding', updated_at = NOW()
      WHERE status = 'pending'
        AND stripe_connected_account_id IS NULL
        AND id IN (
          SELECT DISTINCT tenant_id 
          FROM tenant_channel_configs 
          WHERE enabled = true
        );
    `);
  }
}

export async function down(knex: Knex): Promise<void> {
  // Move 'onboarding' tenants back to 'pending'
  await knex('tenants')
    .where('status', 'onboarding')
    .update({ status: 'pending', updated_at: knex.fn.now() });

  // Note: PostgreSQL doesn't support removing enum values easily
  // The 'onboarding' value will remain in the enum but won't be used
}

