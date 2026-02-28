/**
 * Migration: Create entitlements table
 *
 * Stores the actual access rights granted to users
 * These are created when orders are paid, based on product_entitlements
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('entitlements', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant reference
    table.uuid('tenant_id').notNullable().references('id').inTable('tenants').onDelete('CASCADE');

    // User reference (Clerk user_id)
    table.string('user_id', 255).notNullable();

    // Order reference (source of the entitlement)
    table.uuid('order_id').references('id').inTable('orders').onDelete('SET NULL');

    // Resource definition
    table
      .enum('resource_type', ['course', 'membership', 'bundle', 'service', 'feature'])
      .notNullable();
    table.string('resource_id', 255).notNullable();

    // Status
    table.enum('status', ['active', 'expired', 'revoked']).notNullable().defaultTo('active');

    // Validity period
    table.timestamp('starts_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('ends_at'); // null = unlimited

    // Source tracking
    table.enum('source', ['order', 'manual', 'comp']).notNullable().defaultTo('order');
    table.string('source_ref', 255); // Additional reference (e.g., admin user who granted)

    // Quantity (for features with limits)
    table.integer('quantity').defaultTo(1);

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_entitlements_tenant_id');
    table.index('user_id', 'idx_entitlements_user_id');
    table.index('order_id', 'idx_entitlements_order_id');
    table.index('status', 'idx_entitlements_status');
    table.index('resource_type', 'idx_entitlements_resource_type');
    table.index(['resource_type', 'resource_id'], 'idx_entitlements_resource');
    table.index(['tenant_id', 'user_id'], 'idx_entitlements_tenant_user');
    table.index(['tenant_id', 'user_id', 'status'], 'idx_entitlements_tenant_user_status');
    table.index('ends_at', 'idx_entitlements_ends_at');
    table.index('created_at', 'idx_entitlements_created_at');

    // Composite index for entitlement checks
    table.index(
      ['tenant_id', 'user_id', 'resource_type', 'resource_id', 'status'],
      'idx_entitlements_check'
    );
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_entitlements_updated_at
    BEFORE UPDATE ON entitlements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_entitlements_updated_at ON entitlements');
  await knex.schema.dropTableIfExists('entitlements');
}
