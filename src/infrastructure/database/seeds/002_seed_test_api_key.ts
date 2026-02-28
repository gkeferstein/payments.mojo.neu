/**
 * Seed: Test API Key
 * Creates a test platform admin API key for development/testing
 *
 * WARNING: This is for development only! Never use in production!
 */

import { Knex } from 'knex';
import crypto from 'crypto';
import { logger } from '../../logging/logger';

export async function seed(knex: Knex): Promise<void> {
  // Check if api_keys table exists
  const hasTable = await knex.schema.hasTable('api_keys');
  if (!hasTable) {
    logger.warn('api_keys table does not exist. Please run migrations first.');
    return;
  }

  // Check if test API key already exists
  const existing = await knex('api_keys').where('name', 'Test Platform Admin Key').first();

  if (existing) {
    logger.info('Test API key already exists. Skipping seed.');
    return;
  }

  // Generate a test API key
  // Format: ph_live_<random 32 chars>
  const randomBytes = crypto.randomBytes(16).toString('hex');
  const apiKey = `ph_live_${randomBytes}`;

  // Hash the API key (SHA-256)
  const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
  const keyPrefix = apiKey.substring(0, 8); // First 8 chars for identification

  // Insert the API key
  await knex('api_keys')
    .insert({
      name: 'Test Platform Admin Key',
      description: 'Test API key for development - created by seed script',
      key_hash: keyHash,
      key_prefix: keyPrefix,
      is_active: true,
      created_at: knex.fn.now(),
      updated_at: knex.fn.now(),
    })
    .returning('*');

  logger.info('========================================');
  logger.info('✅ Test API Key created successfully!');
  logger.info('========================================');
  logger.info('API Key (save this - it will not be shown again):');
  logger.info(`  ${apiKey}`);
  logger.info('You can use this key to login to the frontend.');
  logger.info('========================================');

  // Also log to console for immediate visibility during seed execution
  if (process.env.NODE_ENV !== 'production') {
    console.log('');
    console.log('========================================');
    console.log('✅ Test API Key created successfully!');
    console.log('========================================');
    console.log('');
    console.log('API Key (save this - it will not be shown again):');
    console.log('');
    console.log(`  ${apiKey}`);
    console.log('');
    console.log('You can use this key to login to the frontend.');
    console.log('========================================');
    console.log('');
  }
}
