/**
 * Global Jest Teardown
 * Closes all database connections and other resources after all tests complete
 */

import { db } from '../src/infrastructure/database/connection';

export default async function teardown(): Promise<void> {
  try {
    // Only close connection if it exists and is initialized
    // Check if db is defined and has a destroy method
    if (db && typeof db.destroy === 'function') {
      // Close database connection pool
      await db.destroy();
    }
  } catch (error: any) {
    // Log error but don't throw - we want tests to complete even if cleanup fails
    // This is especially important when tests mock the database
    console.error('Error in global teardown:', error.message);
  }
}

