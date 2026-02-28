/**
 * Migration: Create products table
 *
 * Creates the products table for managing purchasable products
 * Products define what can be bought and link to Stripe products/prices
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('products', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Tenant reference (nullable for global products)
    table.uuid('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');

    // Product information
    table.string('name', 255).notNullable();
    table.text('description');
    table.string('sku', 255);

    // Stripe integration
    table.string('stripe_product_id', 255);
    table.string('stripe_price_id', 255);

    // Product type and billing
    table.enum('product_type', ['one_time', 'subscription']).notNullable().defaultTo('one_time');
    table.string('billing_interval', 20); // 'month', 'year', null for one_time

    // Pricing
    table.decimal('price', 12, 2).notNullable().defaultTo(0);
    table.string('currency', 3).notNullable().defaultTo('EUR');

    // Status
    table.enum('status', ['draft', 'active', 'archived']).notNullable().defaultTo('draft');

    // Additional metadata
    table.jsonb('metadata').defaultTo('{}');

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('tenant_id', 'idx_products_tenant_id');
    table.index('status', 'idx_products_status');
    table.index('product_type', 'idx_products_product_type');
    table.index('stripe_product_id', 'idx_products_stripe_product_id');
    table.index('sku', 'idx_products_sku');
    table.index('created_at', 'idx_products_created_at');

    // Unique constraint for SKU per tenant
    table.unique(['tenant_id', 'sku'], 'uq_products_tenant_sku');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_products_updated_at ON products');
  await knex.schema.dropTableIfExists('products');
}
