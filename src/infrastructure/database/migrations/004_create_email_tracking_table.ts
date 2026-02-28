/**
 * Migration: Email Tracking Table
 * 
 * Tracks all sent emails for:
 * - Onboarding reminder emails
 * - Milestone celebrations
 * - General notifications
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Email tracking table
  await knex.schema.createTable('email_tracking', (table) => {
    table.string('id').primary(); // CUID
    table.string('tenant_id').references('id').inTable('tenants').onDelete('CASCADE');
    table.string('email').notNullable().index();
    table.string('email_type').notNullable().index(); // welcome, reminder_1d, reminder_2d, etc.
    table.string('subject').notNullable();
    table.string('resend_id'); // ID from Resend API
    table.string('status').notNullable().defaultTo('pending'); // pending, sent, delivered, opened, clicked, bounced, failed
    table.jsonb('metadata').defaultTo('{}'); // Additional data
    table.timestamp('sent_at');
    table.timestamp('delivered_at');
    table.timestamp('opened_at');
    table.timestamp('clicked_at');
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    
    // Index for finding pending reminders
    table.index(['email_type', 'status']);
  });

  // Tenant milestones table - tracks revenue milestones
  await knex.schema.createTable('tenant_milestones', (table) => {
    table.string('id').primary(); // CUID
    table.string('tenant_id').references('id').inTable('tenants').onDelete('CASCADE').unique();
    table.boolean('stripe_onboarding_complete').defaultTo(false);
    table.timestamp('stripe_completed_at');
    table.boolean('first_payment_received').defaultTo(false);
    table.timestamp('first_payment_at');
    table.integer('first_payment_amount'); // in cents
    table.boolean('milestone_1000_reached').defaultTo(false);
    table.timestamp('milestone_1000_at');
    table.boolean('milestone_5000_reached').defaultTo(false);
    table.timestamp('milestone_5000_at');
    table.boolean('milestone_10000_reached').defaultTo(false);
    table.timestamp('milestone_10000_at');
    table.integer('total_revenue').defaultTo(0); // cumulative revenue in cents
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    
    table.index('tenant_id');
  });

  // Onboarding tracking - for reminder emails
  await knex.schema.createTable('onboarding_tracking', (table) => {
    table.string('id').primary(); // CUID
    table.string('email').notNullable().unique();
    table.string('first_name');
    table.string('last_name');
    table.string('tenant_id').references('id').inTable('tenants').onDelete('SET NULL');
    table.string('clerk_user_id');
    table.timestamp('email_submitted_at').notNullable();
    table.boolean('stripe_completed').defaultTo(false);
    table.timestamp('stripe_completed_at');
    table.boolean('reminder_1d_sent').defaultTo(false);
    table.boolean('reminder_2d_sent').defaultTo(false);
    table.boolean('reminder_4d_sent').defaultTo(false);
    table.boolean('reminder_7d_sent').defaultTo(false);
    table.timestamp('created_at').defaultTo(knex.fn.now());
    table.timestamp('updated_at').defaultTo(knex.fn.now());
    
    table.index('email');
    table.index('stripe_completed');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('onboarding_tracking');
  await knex.schema.dropTableIfExists('tenant_milestones');
  await knex.schema.dropTableIfExists('email_tracking');
}
