/**
 * Validate Database Schema
 * Checks if all required tables exist
 */

import { db } from '../infrastructure/database/connection';
import { logger } from '../infrastructure/logging/logger';

const REQUIRED_TABLES = [
  'customers',
  'orders',
  'order_items',
  'payments',
  'order_status_history',
  'payment_status_history',
  'idempotency_keys',
  'payment_providers',
];

async function validateSchema(): Promise<void> {
  try {
    // CLI script - use console.log for direct output
    console.log('Validating database schema...\n');

    const missingTables: string[] = [];

    for (const tableName of REQUIRED_TABLES) {
      const exists = await db.schema.hasTable(tableName);

      if (exists) {
        console.log(`✅ ${tableName}`);
      } else {
        console.log(`❌ ${tableName} - MISSING!`);
        missingTables.push(tableName);
      }
    }

    if (missingTables.length > 0) {
      logger.error('Schema validation failed - missing tables', { missingTables });
      console.log('\n❌ Schema validation failed - missing tables:', missingTables.join(', '));
      process.exit(1);
    } else {
      logger.info('Schema validation complete - all tables exist');
      console.log('\n✅ Schema validation complete');
      process.exit(0);
    }
  } catch (error: any) {
    logger.error('Schema validation failed', { error: error.message, stack: error.stack });
    console.error('❌ Schema validation failed:', error.message);
    process.exit(1);
  }
}

validateSchema();
