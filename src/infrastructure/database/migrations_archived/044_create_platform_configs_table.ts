/**
 * Migration: Create platform_configs table
 *
 * Stores platform-wide configuration settings (Stripe keys, Clerk keys, etc.)
 * Allows runtime configuration changes without modifying .env files
 * Secrets are encrypted before storage
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('platform_configs', (table) => {
    // Primary key
    table.string('key', 100).primary(); // e.g., 'STRIPE_SECRET_KEY', 'CLERK_SECRET_KEY'

    // Configuration value (encrypted for secrets)
    table.text('value').notNullable();

    // Category for grouping (stripe, clerk, database, general)
    table.string('category', 50).notNullable();

    // Whether this is a secret (should be encrypted)
    table.boolean('is_secret').notNullable().defaultTo(false);

    // Whether this config is required
    table.boolean('required').notNullable().defaultTo(false);

    // Label for display
    table.string('label', 255).notNullable();

    // Hint/description
    table.text('hint');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('category', 'idx_platform_configs_category');
    table.index('required', 'idx_platform_configs_required');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_platform_configs_updated_at
    BEFORE UPDATE ON platform_configs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_platform_configs_updated_at ON platform_configs');
  await knex.schema.dropTableIfExists('platform_configs');
}





