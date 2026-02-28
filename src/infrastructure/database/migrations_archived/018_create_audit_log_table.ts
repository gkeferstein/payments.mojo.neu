/**
 * Migration: Create audit_log table
 *
 * Centralized audit logging for all critical changes in the system
 * Tracks changes to orders, payments, invoices, settings, and configurations
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('audit_log', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Entity information
    table.string('entity_type', 50).notNullable(); // 'order', 'payment', 'invoice', 'channel_config', 'payment_provider', 'api_key'
    table.uuid('entity_id'); // ID of the affected entity (nullable for some entity types)

    // Action information
    table.string('action', 50).notNullable(); // 'create', 'update', 'delete', 'status_change', 'amount_change', 'metadata_change'
    table.string('field_name', 100); // Name of the field that changed (for update actions)

    // Change tracking
    table.text('old_value'); // JSON string of old value
    table.text('new_value'); // JSON string of new value

    // Who/what made the change
    table.string('changed_by', 255).notNullable(); // 'system', 'webhook:stripe', 'api_key:abc123', 'user:admin@example.com'
    table.string('change_reason', 500); // Optional reason for the change
    table.string('request_id', 100); // Request ID for tracking

    // Additional context
    table.jsonb('metadata').defaultTo('{}'); // Additional data about the change

    // When it changed
    table.timestamp('changed_at').notNullable().defaultTo(knex.fn.now());

    // Indexes for common queries
    table.index('entity_type', 'idx_audit_log_entity_type');
    table.index('entity_id', 'idx_audit_log_entity_id');
    table.index(['entity_type', 'entity_id'], 'idx_audit_log_entity');
    table.index('action', 'idx_audit_log_action');
    table.index('changed_by', 'idx_audit_log_changed_by');
    table.index('changed_at', 'idx_audit_log_changed_at');
    table.index('request_id', 'idx_audit_log_request_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('audit_log');
}
