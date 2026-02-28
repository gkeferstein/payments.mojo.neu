/**
 * Transaction Utilities
 * Provides transaction wrapper for atomic database operations
 */

import { db } from './index';
import { logger } from '../logging/logger';

/**
 * Execute a function within a database transaction
 * Automatically commits on success or rolls back on error
 *
 * @param fn Function to execute within transaction
 * @param context Optional context information for logging (operation type, entity IDs, etc.)
 * @returns Result of the function
 * @throws Error if transaction fails
 */
export async function withTransaction<T>(
  fn: (trx: any) => Promise<T>,
  context?: Record<string, any>
): Promise<T> {
  const trx = await db.transaction();

  try {
    const result = await fn(trx);
    await trx.commit();
    return result;
  } catch (error: any) {
    // Attempt rollback, but don't fail if rollback itself fails
    try {
      await trx.rollback();
    } catch (rollbackError: any) {
      // Log rollback failure but don't mask original error
      logger.error('Transaction rollback failed', {
        rollbackError: rollbackError.message,
        rollbackStack: rollbackError.stack,
        originalError: error.message,
        ...(context && { context }),
      });
    }
    
    logger.error('Transaction rolled back', {
      error: error.message,
      stack: error.stack,
      ...(context && { context }),
    });
    throw error;
  }
}

/**
 * Execute multiple operations atomically
 * All operations must succeed or all are rolled back
 *
 * @param operations Array of functions to execute within transaction
 * @returns Array of results
 */
export async function executeAtomically<T>(
  operations: Array<(trx: any) => Promise<T>>
): Promise<T[]> {
  return await withTransaction(async (trx) => {
    const results: T[] = [];
    for (const operation of operations) {
      const result = await operation(trx);
      results.push(result);
    }
    return results;
  });
}
