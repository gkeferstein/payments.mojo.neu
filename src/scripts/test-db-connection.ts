/**
 * Test Database Connection
 * Simple script to verify database connectivity
 */

import { db } from '../infrastructure/database/connection';
import { logger } from '../infrastructure/logging/logger';

async function testConnection(): Promise<void> {
  try {
    // CLI script - use console.log for direct output
    const result = await db.raw('SELECT NOW() as current_time');

    logger.info('Database connection successful', { currentTime: result.rows[0].current_time });
    console.log('✅ Database connection successful!');
    console.log(`Current time: ${result.rows[0].current_time}`);

    process.exit(0);
  } catch (error: any) {
    logger.error('Database connection failed', { error: error.message, stack: error.stack });
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

testConnection();
