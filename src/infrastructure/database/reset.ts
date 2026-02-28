/**
 * Database Reset Script
 * KISS: Vollständiger Reset für sauberen Start mit CUIDs
 * 
 * WARNUNG: Diese Script löscht ALLE Daten in der Datenbank!
 * Nur in Development verwenden.
 * 
 * Usage:
 *   NODE_ENV=development tsx src/infrastructure/database/reset.ts
 */

import knex from 'knex';
import path from 'path';
import { logger } from '../logging/logger';

// Load knexfile from project root
// eslint-disable-next-line @typescript-eslint/no-var-requires
const config = require(path.resolve(process.cwd(), 'knexfile.js'));

const environment = process.env.NODE_ENV || 'development';
const knexConfig = config[environment as keyof typeof config];

if (!knexConfig) {
  logger.error(`No database configuration found for environment: ${environment}`);
  process.exit(1);
}

// Prevent accidental production reset
if (environment === 'production') {
  logger.error('❌ Database reset is NOT allowed in production environment!');
  process.exit(1);
}

const db = knex(knexConfig);

async function resetDatabase(): Promise<void> {
  try {
    logger.warn('⚠️  RESETTING DATABASE - ALL DATA WILL BE LOST!');
    logger.warn(`⚠️  Environment: ${environment}`);
    logger.warn('⚠️  This will drop ALL tables and recreate the schema with CUID support.');
    
    // KISS: Droppe einfach alle Tabellen direkt mit CASCADE
    // Das ist einfacher und zuverlässiger als komplexes Rollback
    logger.info('Dropping all tables with CASCADE...');
    
    const tablesToDrop = [
      'help_audit_logs',
      'payment_providers',
      'customer_clerk_mapping',
      'webhook_events',
      'idempotency_keys',
      'datev_configs',
      'tax_settings',
      'invoice_templates',
      'tenant_channel_configs',
      'channel_configs',
      'platform_configs',
      'sessions',
      'tenant_api_keys',
      'api_keys',
      'affiliate_customer_tracking',
      'affiliate_commissions',
      'entitlements',
      'product_entitlements',
      'ledger_entries',
      'audit_log',
      'invoice_status_history',
      'payment_status_history',
      'order_status_history',
      'invoice_number_configs',
      'invoice_items',
      'invoices',
      'payments',
      'order_items',
      'orders',
      'products',
      'customers',
      'waitlist',
      'tenants', // Zuletzt (Referenz von allen anderen)
    ];
    
    // Droppe alle Tabellen mit CASCADE (ignoriert Foreign Key Constraints)
    for (const table of tablesToDrop) {
      try {
        await db.raw(`DROP TABLE IF EXISTS "${table}" CASCADE;`);
      } catch (error: any) {
        // Ignoriere Fehler (Tabelle existiert möglicherweise nicht)
        logger.debug(`Table ${table} already dropped or doesn't exist`);
      }
    }
    
    // Droppe Funktionen (mit CASCADE für Dependencies)
    try {
      await db.raw('DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE;');
      await db.raw('DROP FUNCTION IF EXISTS log_invoice_status_change() CASCADE;');
      await db.raw('DROP FUNCTION IF EXISTS log_payment_status_change() CASCADE;');
      await db.raw('DROP FUNCTION IF EXISTS log_order_status_change() CASCADE;');
    } catch (error: any) {
      // Ignoriere Fehler (Funktionen existieren möglicherweise nicht)
      logger.debug('Functions already dropped or don\'t exist');
    }
    
    // Stelle sicher, dass knex_migrations Tabellen gelöscht sind
    await db.schema.dropTableIfExists('knex_migrations_lock');
    await db.schema.dropTableIfExists('knex_migrations');
    
    logger.info('✅ All tables dropped');
    
    // Run up migration (creates fresh schema with CUID support)
    // KISS: Importiere und führe Migrationen direkt aus (umgeht Knex .d.ts Problem)
    logger.info('Running migrations to create fresh schema with CUIDs...');
    
    try {
      // Importiere und führe erste Migration direkt aus
      const { up: upInitialSchema } = await import('./migrations/001_initial_schema');
      await upInitialSchema(db);
      logger.info('✅ Initial schema created');
      
      // Prüfe ob zweite Migration existiert (waitlist)
      try {
        const { up: upWaitlist } = await import('./migrations/002_create_waitlist_table');
        await upWaitlist(db);
        logger.info('✅ Waitlist table created');
      } catch (error: any) {
        if (!error.message?.includes('Cannot find module')) {
          throw error;
        }
        // Zweite Migration existiert möglicherweise nicht - ignorieren
        logger.debug('Waitlist migration not found (optional)');
      }
      
      // Erstelle knex_migrations Tabelle (falls sie noch nicht existiert)
      const migrationsTableExists = await db.schema.hasTable('knex_migrations');
      if (!migrationsTableExists) {
        await db.schema.createTable('knex_migrations', (table) => {
          table.increments('id').primary();
          table.string('name', 255).notNullable().unique();
          table.integer('batch').notNullable();
          table.timestamp('migration_time').notNullable().defaultTo(db.fn.now());
        });
      }
      
      // Aktualisiere knex_migrations Tabelle manuell (für Konsistenz)
      try {
        await db('knex_migrations').insert([
          { name: '001_initial_schema.ts', batch: 1 },
          { name: '002_create_waitlist_table.ts', batch: 1 },
        ]).onConflict('name').ignore();
      } catch (error: any) {
        // Ignoriere Fehler wenn Einträge bereits existieren
        logger.debug('Migration entries already exist or error inserting:', error.message);
      }
      
      // Erstelle knex_migrations_lock Tabelle (falls sie noch nicht existiert)
      const lockTableExists = await db.schema.hasTable('knex_migrations_lock');
      if (!lockTableExists) {
        await db.schema.createTable('knex_migrations_lock', (table) => {
          table.increments('index').primary();
          table.integer('is_locked').defaultTo(0);
        });
        await db('knex_migrations_lock').insert({ is_locked: 0 });
      }
      
      logger.info('✅ Fresh schema created with CUID support');
    } catch (migrationError: any) {
      logger.error('Migration execution failed', {
        error: migrationError.message,
        stack: migrationError.stack,
      });
      throw migrationError;
    }
    
    logger.info('✅ Database reset complete!');
    logger.info('💡 All IDs will now be CUIDs (consistent with auth.mojo)');
    logger.info('💡 No more mapping needed - all services use CUIDs');
    await db.destroy();
    process.exit(0);
  } catch (error: any) {
    logger.error('❌ Database reset failed', {
      error: error.message,
      stack: error.stack,
    });
    await db.destroy();
    process.exit(1);
  }
}

// Run reset
resetDatabase();
