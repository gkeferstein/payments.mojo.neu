/**
 * Migration: Add slug and clerk_org_id to tenants table
 *
 * Adds the missing fields for @gkeferstein/tenant consistency:
 * - slug: Human-readable tenant identifier
 * - clerk_org_id: Clerk Organization ID for SSO mapping
 * - is_personal: Flag for personal vs organization tenants
 *
 * This aligns payments.mojo with the unified tenant schema used across all MOJO services.
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Add new columns
  await knex.schema.alterTable('tenants', (table) => {
    // Human-readable identifier (unique)
    table.string('slug', 255).unique().nullable();

    // Clerk Organization ID for SSO mapping
    table.string('clerk_org_id', 255).unique().nullable();

    // Personal tenant flag
    table.boolean('is_personal').notNullable().defaultTo(false);
  });

  // Generate slugs for existing tenants based on name
  const tenants = await knex('tenants').select('id', 'name');

  for (const tenant of tenants) {
    // Convert name to slug: lowercase, replace spaces with dashes, remove special chars
    const slug =
      tenant.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .substring(0, 63) || `tenant-${tenant.id.substring(0, 8)}`;

    // Ensure uniqueness by appending number if needed
    let finalSlug = slug;
    let counter = 1;
    while (await knex('tenants').where({ slug: finalSlug }).whereNot({ id: tenant.id }).first()) {
      finalSlug = `${slug}-${counter}`;
      counter++;
    }

    await knex('tenants').where({ id: tenant.id }).update({ slug: finalSlug });
  }

  // Make slug NOT NULL after populating
  await knex.schema.alterTable('tenants', (table) => {
    table.string('slug', 255).notNullable().alter();
  });

  // Add indexes
  await knex.schema.alterTable('tenants', (table) => {
    table.index('clerk_org_id', 'idx_tenants_clerk_org_id');
    table.index('is_personal', 'idx_tenants_is_personal');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('tenants', (table) => {
    table.dropIndex('clerk_org_id', 'idx_tenants_clerk_org_id');
    table.dropIndex('is_personal', 'idx_tenants_is_personal');
    table.dropColumn('slug');
    table.dropColumn('clerk_org_id');
    table.dropColumn('is_personal');
  });
}
