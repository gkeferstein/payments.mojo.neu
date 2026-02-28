/**
 * Migration: Add API fields to tenant_channel_configs table
 * 
 * Adds missing columns that the service expects:
 * - api_key, api_secret (in addition to consumer_key, consumer_secret)
 * - base_url (in addition to api_url)
 * - callback_url, webhook_url, webhook_secret
 * 
 * This migration makes the schema compatible with tenant-channel-config.service.ts
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const tableExists = await knex.schema.hasTable('tenant_channel_configs');
  
  if (!tableExists) {
    console.log('tenant_channel_configs table does not exist, skipping migration');
    return;
  }

  // Add api_key column (if not exists)
  const hasApiKey = await knex.schema.hasColumn('tenant_channel_configs', 'api_key');
  if (!hasApiKey) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('api_key');
    });
    console.log('Added api_key column to tenant_channel_configs');
  }

  // Add api_secret column (if not exists)
  const hasApiSecret = await knex.schema.hasColumn('tenant_channel_configs', 'api_secret');
  if (!hasApiSecret) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('api_secret');
    });
    console.log('Added api_secret column to tenant_channel_configs');
  }

  // Add base_url column (if not exists)
  const hasBaseUrl = await knex.schema.hasColumn('tenant_channel_configs', 'base_url');
  if (!hasBaseUrl) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('base_url');
    });
    console.log('Added base_url column to tenant_channel_configs');
  }

  // Add callback_url column (if not exists)
  const hasCallbackUrl = await knex.schema.hasColumn('tenant_channel_configs', 'callback_url');
  if (!hasCallbackUrl) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('callback_url');
    });
    console.log('Added callback_url column to tenant_channel_configs');
  }

  // Add webhook_url column (if not exists)
  const hasWebhookUrl = await knex.schema.hasColumn('tenant_channel_configs', 'webhook_url');
  if (!hasWebhookUrl) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('webhook_url');
    });
    console.log('Added webhook_url column to tenant_channel_configs');
  }

  // Add webhook_secret column (if not exists)
  const hasWebhookSecret = await knex.schema.hasColumn('tenant_channel_configs', 'webhook_secret');
  if (!hasWebhookSecret) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.text('webhook_secret');
    });
    console.log('Added webhook_secret column to tenant_channel_configs');
  }

  // Add config column (if not exists) - might be needed for JSON config
  const hasConfig = await knex.schema.hasColumn('tenant_channel_configs', 'config');
  if (!hasConfig) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.jsonb('config').defaultTo('{}');
    });
    console.log('Added config column to tenant_channel_configs');
  }

  // Add last_test_at, last_test_status, last_test_message columns (if not exists)
  const hasLastTestAt = await knex.schema.hasColumn('tenant_channel_configs', 'last_test_at');
  if (!hasLastTestAt) {
    await knex.schema.alterTable('tenant_channel_configs', (table) => {
      table.timestamp('last_test_at');
      table.string('last_test_status', 50);
      table.text('last_test_message');
    });
    console.log('Added test status columns to tenant_channel_configs');
  }
}

export async function down(knex: Knex): Promise<void> {
  const tableExists = await knex.schema.hasTable('tenant_channel_configs');
  
  if (!tableExists) {
    return;
  }

  // Remove added columns
  await knex.schema.alterTable('tenant_channel_configs', (table) => {
    table.dropColumn('api_key');
    table.dropColumn('api_secret');
    table.dropColumn('base_url');
    table.dropColumn('callback_url');
    table.dropColumn('webhook_url');
    table.dropColumn('webhook_secret');
    table.dropColumn('config');
    table.dropColumn('last_test_at');
    table.dropColumn('last_test_status');
    table.dropColumn('last_test_message');
  });
}
