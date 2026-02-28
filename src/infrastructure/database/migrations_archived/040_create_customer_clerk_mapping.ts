/**
 * Migration: Create customer_clerk_mapping table
 *
 * Maps customers in payments.mojo to Clerk user IDs from accounts.mojo
 * This enables DSGVO integration: accounts.mojo can find customer data by clerkUserId
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('customer_clerk_mapping', (table) => {
    // Primary key
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    // Customer reference
    table
      .uuid('customer_id')
      .notNullable()
      .references('id')
      .inTable('customers')
      .onDelete('CASCADE');

    // Clerk user ID from accounts.mojo
    table.string('clerk_user_id', 255).notNullable().unique();

    // Timestamps
    table.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());

    // Indexes
    table.index('clerk_user_id', 'idx_customer_clerk_user_id');
    table.index('customer_id', 'idx_customer_clerk_customer_id');
    table.index(['customer_id', 'clerk_user_id'], 'idx_customer_clerk_pair');
  });

  // Create trigger to update updated_at timestamp
  await knex.raw(`
    CREATE TRIGGER update_customer_clerk_mapping_updated_at
    BEFORE UPDATE ON customer_clerk_mapping
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(
    'DROP TRIGGER IF EXISTS update_customer_clerk_mapping_updated_at ON customer_clerk_mapping'
  );
  await knex.schema.dropTableIfExists('customer_clerk_mapping');
}
