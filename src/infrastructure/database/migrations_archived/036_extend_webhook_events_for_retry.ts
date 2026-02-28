/**
 * Migration: Extend webhook_events table for retry logic
 *
 * Adds fields to support webhook retry and error tracking:
 * - status: processing status of the webhook event
 * - error_message: last error message if processing failed
 * - attempt_count: number of processing attempts
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('webhook_events', (table) => {
    // Processing status
    table
      .enum('status', ['pending', 'processing', 'processed', 'failed', 'skipped'])
      .notNullable()
      .defaultTo('processed');

    // Error tracking
    table.text('error_message');
    table.integer('attempt_count').notNullable().defaultTo(1);

    // Index for retry queries
    table.index('status', 'idx_webhook_events_status');
    table.index(['status', 'attempt_count'], 'idx_webhook_events_retry');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('webhook_events', (table) => {
    table.dropIndex('idx_webhook_events_status');
    table.dropIndex('idx_webhook_events_retry');

    table.dropColumn('status');
    table.dropColumn('error_message');
    table.dropColumn('attempt_count');
  });
}
