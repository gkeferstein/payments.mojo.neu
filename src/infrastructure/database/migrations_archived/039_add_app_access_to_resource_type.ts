/**
 * Migration: Add 'app_access' to resource_type CHECK constraint
 *
 * The resource_type CHECK constraint was missing the 'app_access' value which is needed
 * for granting access to MOJO platform apps (pos, checkin, payments, etc.)
 *
 * This migration also adds 'import' and 'migration' to the entitlement source CHECK constraint
 * to support data migrations and imports.
 */

import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Update CHECK constraint on product_entitlements.resource_type to include 'app_access'
  await knex.raw(`
    ALTER TABLE product_entitlements 
    DROP CONSTRAINT IF EXISTS product_entitlements_resource_type_check;
  `);
  await knex.raw(`
    ALTER TABLE product_entitlements 
    ADD CONSTRAINT product_entitlements_resource_type_check 
    CHECK (resource_type = ANY (ARRAY['course'::text, 'membership'::text, 'bundle'::text, 'service'::text, 'feature'::text, 'app_access'::text]));
  `);

  // Update CHECK constraint on entitlements.resource_type to include 'app_access'
  await knex.raw(`
    ALTER TABLE entitlements 
    DROP CONSTRAINT IF EXISTS entitlements_resource_type_check;
  `);
  await knex.raw(`
    ALTER TABLE entitlements 
    ADD CONSTRAINT entitlements_resource_type_check 
    CHECK (resource_type = ANY (ARRAY['course'::text, 'membership'::text, 'bundle'::text, 'service'::text, 'feature'::text, 'app_access'::text]));
  `);

  // Update CHECK constraint on entitlements.source to include 'import' and 'migration'
  await knex.raw(`
    ALTER TABLE entitlements 
    DROP CONSTRAINT IF EXISTS entitlements_source_check;
  `);
  await knex.raw(`
    ALTER TABLE entitlements 
    ADD CONSTRAINT entitlements_source_check 
    CHECK (source = ANY (ARRAY['order'::text, 'manual'::text, 'comp'::text, 'import'::text, 'migration'::text]));
  `);
}

export async function down(knex: Knex): Promise<void> {
  // Restore original CHECK constraints (without app_access, import, migration)
  await knex.raw(`
    ALTER TABLE product_entitlements 
    DROP CONSTRAINT IF EXISTS product_entitlements_resource_type_check;
  `);
  await knex.raw(`
    ALTER TABLE product_entitlements 
    ADD CONSTRAINT product_entitlements_resource_type_check 
    CHECK (resource_type = ANY (ARRAY['course'::text, 'membership'::text, 'bundle'::text, 'service'::text, 'feature'::text]));
  `);

  await knex.raw(`
    ALTER TABLE entitlements 
    DROP CONSTRAINT IF EXISTS entitlements_resource_type_check;
  `);
  await knex.raw(`
    ALTER TABLE entitlements 
    ADD CONSTRAINT entitlements_resource_type_check 
    CHECK (resource_type = ANY (ARRAY['course'::text, 'membership'::text, 'bundle'::text, 'service'::text, 'feature'::text]));
  `);

  await knex.raw(`
    ALTER TABLE entitlements 
    DROP CONSTRAINT IF EXISTS entitlements_source_check;
  `);
  await knex.raw(`
    ALTER TABLE entitlements 
    ADD CONSTRAINT entitlements_source_check 
    CHECK (source = ANY (ARRAY['order'::text, 'manual'::text, 'comp'::text]));
  `);
}
