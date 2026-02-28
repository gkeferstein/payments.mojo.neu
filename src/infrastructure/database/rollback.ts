/**
 * Database Rollback Script
 * Rolls back the last migration batch using Knex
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

async function rollbackMigrations(): Promise<void> {
  try {
    logger.info('Rolling back last migration batch...');
    
    // Get current migration status
    const [completed] = await db.migrate.list();
    
    if (completed.length === 0) {
      logger.info('No migrations to roll back.');
      await db.destroy();
      process.exit(0);
    }
    
    // Rollback
    const [batchNo, migrations] = await db.migrate.rollback();
    
    logger.info(`Rollback completed for batch ${batchNo}`);
    logger.info(`Rolled back migrations: ${migrations.join(', ')}`);
    
    await db.destroy();
    process.exit(0);
  } catch (error: any) {
    logger.error('Rollback failed', {
      error: error.message,
      stack: error.stack,
    });
    await db.destroy();
    process.exit(1);
  }
}

// Run rollback
rollbackMigrations();

