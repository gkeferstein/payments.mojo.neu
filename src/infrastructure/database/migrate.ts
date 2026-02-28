/**
 * Database Migration Script
 * Runs all pending migrations using Knex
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

// Use the configured migrations directory (dist/infrastructure/database/migrations)
// Migration files should be compiled to JS before running
const db = knex(knexConfig);

async function runMigrations(): Promise<void> {
  try {
    logger.info('Starting database migrations...');
    
    // Get current migration status
    const [completed, pending] = await db.migrate.list();
    
    logger.info(`Completed migrations: ${completed.length}`);
    logger.info(`Pending migrations: ${pending.length}`);
    
    if (pending.length === 0) {
      logger.info('No pending migrations. Database is up to date.');
      await db.destroy();
      process.exit(0);
    }
    
    // Run migrations
    logger.info('Running pending migrations...');
    const [batchNo, migrations] = await db.migrate.latest();
    
    logger.info(`Migration batch ${batchNo} completed successfully!`);
    logger.info(`Applied migrations: ${migrations.join(', ')}`);
    
    await db.destroy();
    process.exit(0);
  } catch (error: any) {
    logger.error('Migration failed', {
      error: error.message,
      stack: error.stack,
    });
    await db.destroy();
    process.exit(1);
  }
}

// Run migrations
runMigrations();

