/**
 * Migration: Add product_category to products table
 *
 * Adds product_category enum field to distinguish between physical goods,
 * digital goods, and services for Apple App Store compliance and payment
 * processing rules.
 *
 * Default value is 'physical' (safest option - no Apple commission required)
 */

import { Knex } from 'knex';
import { logger } from '../../logging/logger';

export async function up(knex: Knex): Promise<void> {
  // Check if products table exists
  const hasProductsTable = await knex.schema.hasTable('products');
  if (!hasProductsTable) {
    logger.warn('Products table does not exist. Skipping migration 046.');
    return;
  }

  // Check if column already exists
  const hasColumn = await knex.schema.hasColumn('products', 'product_category');
  if (hasColumn) {
    logger.info('Column product_category already exists. Skipping migration 046.');
    return;
  }

  await knex.schema.alterTable('products', (table) => {
    // Product category: physical, digital, or service
    // Default to 'physical' (safest - no Apple commission required)
    table
      .enum('product_category', ['physical', 'digital', 'service'])
      .notNullable()
      .defaultTo('physical');

    // Add index for filtering by category
    table.index('product_category', 'idx_products_product_category');
  });

  logger.info('Added product_category to products table');
}

export async function down(knex: Knex): Promise<void> {
  const hasProductsTable = await knex.schema.hasTable('products');
  if (!hasProductsTable) {
    return;
  }

  const hasColumn = await knex.schema.hasColumn('products', 'product_category');
  if (!hasColumn) {
    return;
  }

  await knex.schema.alterTable('products', (table) => {
    table.dropIndex('product_category', 'idx_products_product_category');
    table.dropColumn('product_category');
  });

  // Drop enum type (PostgreSQL specific)
  await knex.raw("DROP TYPE IF EXISTS products_product_category_enum");
}




