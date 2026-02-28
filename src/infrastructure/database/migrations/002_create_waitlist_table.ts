/**
 * Migration: Create Waitlist Table
 * 
 * Creates the waitlist table for managing registration waitlist entries.
 * 
 * @version 2.0.0 - CUID Migration
 * @date 2026-01-10
 * 
 * KISS: CUID statt UUID - konsistent mit auth.mojo und anderen Tabellen
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('waitlist', (table) => {
    // KISS: CUID statt UUID - konsistent mit auth.mojo
    table.string('id', 255).primary(); // CUID wird im Code generiert (createId())
    table.string('email', 255).notNullable();
    table.integer('position').notNullable();
    table.string('source', 50); // 'landing', 'signup', etc.
    table.timestamp('invited_at').nullable();
    table.timestamp('created_at').notNullable().defaultTo(knex.raw('NOW()'));
    table.timestamp('updated_at').notNullable().defaultTo(knex.raw('NOW()'));

    // Indexes
    table.index('email');
    table.index('position');
    table.index('invited_at');
    table.index('created_at');
    table.unique(['email']); // Prevent duplicate emails
  });

  // Create trigger for updated_at
  await knex.raw(`
    CREATE TRIGGER update_waitlist_updated_at
    BEFORE UPDATE ON waitlist
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TRIGGER IF EXISTS update_waitlist_updated_at ON waitlist');
  await knex.schema.dropTableIfExists('waitlist');
}



