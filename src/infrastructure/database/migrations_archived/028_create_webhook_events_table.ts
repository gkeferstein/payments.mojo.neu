/**
 * Migration: Create webhook_events table
 *
 * Stores webhook events for idempotency checking
 * Prevents duplicate processing of webhook events from Stripe and other providers
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('webhook_events', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('event_id', 255).notNullable().unique(); // Stripe event ID (evt_...)
    table.string('provider', 50).notNullable(); // 'stripe', 'btcpay', etc.
    table.string('event_type', 100).notNullable(); // 'payment_intent.succeeded', etc.
    table.jsonb('event_data').notNullable(); // Full event data for reference
    table.timestamp('processed_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('event_id', 'idx_webhook_events_event_id');
    table.index(['provider', 'event_type'], 'idx_webhook_events_provider_type');
    table.index('processed_at', 'idx_webhook_events_processed_at');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('webhook_events');
}
