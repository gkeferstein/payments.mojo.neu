/**
 * Database Connection
 * PostgreSQL connection using Knex.js with connection pooling
 */

import knex, { Knex } from 'knex';
import path from 'path';
import { logger } from '../logging/logger';

// Load knexfile from project root
// In dist, we're at dist/infrastructure/database/connection.js
// knexfile.js is at project root
// Using require() for CommonJS compatibility (knexfile.js is CommonJS)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const config = require(path.resolve(__dirname, '../../../knexfile.js'));

const environment = process.env.NODE_ENV || 'development';
const knexConfig = config[environment as keyof typeof config];

if (!knexConfig) {
  throw new Error(`No database configuration found for environment: ${environment}`);
}

// Create Knex instance with connection pooling
export const db: Knex = knex(knexConfig);

// Track query start times for performance monitoring
const queryStartTimes = new Map<string, number>();

// Monitor connection pool events
// In Knex 3.x, query events provide query info but query object is not an EventEmitter
// We track queries and use query-response event for completion
db.on('query', (query: any) => {
  const queryId = `${Date.now()}-${Math.random()}`; // Unique ID for this query
  queryStartTimes.set(queryId, Date.now());
  
  // Store query info for later use in query-response
  if (query) {
    (query as any)._queryId = queryId;
    (query as any)._sql = query.sql;
    (query as any)._bindings = query.bindings;
  }
  
  // Try to use query.on if available (Knex < 3.x)
  if (query && typeof query.on === 'function') {
    query.on('end', () => {
      const startTime = queryStartTimes.get(queryId);
      if (startTime) {
        const duration = Date.now() - startTime;
        queryStartTimes.delete(queryId);
        recordQueryMetrics(query?.sql || 'unknown', duration, query?.bindings);
      }
    });
  }
  
  if (process.env.NODE_ENV === 'development' && process.env.DB_DEBUG === 'true') {
    logger.debug('Database query', {
      sql: query?.sql,
      bindings: query?.bindings,
    });
  }
});

// Track query completion in Knex 3.x using query-response event
db.on('query-response', (_response: any, query: any) => {
  const queryId = (query as any)?._queryId;
  if (queryId && queryStartTimes.has(queryId)) {
    const startTime = queryStartTimes.get(queryId)!;
    const duration = Date.now() - startTime;
    queryStartTimes.delete(queryId);
    
    const sql = (query as any)?._sql || query?.sql || 'unknown';
    const bindings = (query as any)?._bindings || query?.bindings;
    recordQueryMetrics(sql, duration, bindings);
  }
});

/**
 * Record query metrics (helper function to avoid code duplication)
 */
function recordQueryMetrics(sql: string, duration: number, bindings?: any[]): void {
  // Import query performance monitor (dynamic to avoid circular dependencies)
  import('../monitoring/query-performance').then(({ queryPerformanceMonitor }) => {
    queryPerformanceMonitor.recordQuery(sql, duration, bindings);
  }).catch(() => {
    // Silently fail if monitoring not available
  });
  
  // Record metrics
  import('../monitoring/metrics').then(({ metrics }) => {
    metrics.histogram('db_query', duration, {
      table: extractTableName(sql),
    });
  }).catch(() => {
    // Silently fail if metrics not available
  });
}

db.on('query-error', (error: any, query: any) => {
  const duration = query.responseTime || 0;
  
  // Track failed query
  import('../monitoring/query-performance').then(({ queryPerformanceMonitor }) => {
    queryPerformanceMonitor.recordQuery(query?.sql || 'unknown', duration, query?.bindings, error.message);
  }).catch(() => {
    // Silently fail if monitoring not available
  });
  
  // Record error metric
  import('../monitoring/metrics').then(({ metrics }) => {
    metrics.increment('db_query_errors', {
      table: extractTableName(query?.sql || 'unknown'),
    });
  }).catch(() => {
    // Silently fail if metrics not available
  });
  
  logger.error('Database query error', {
    error: error.message,
    sql: query?.sql,
    bindings: query?.bindings,
    stack: error.stack,
  });
});

/**
 * Extract table name from SQL query (simple heuristic)
 */
function extractTableName(sql: string): string {
  const match = sql.match(/\bFROM\s+["']?(\w+)["']?/i) || 
                sql.match(/\bINTO\s+["']?(\w+)["']?/i) ||
                sql.match(/\bUPDATE\s+["']?(\w+)["']?/i) ||
                sql.match(/\bINSERT\s+INTO\s+["']?(\w+)["']?/i);
  return match ? match[1] : 'unknown';
}

// Log pool status periodically in production (every 5 minutes)
// Don't start interval in test environment to avoid open handles
let poolStatusInterval: NodeJS.Timeout | null = null;
if (process.env.NODE_ENV === 'production' && process.env.JEST_WORKER_ID === undefined) {
  poolStatusInterval = setInterval(
    async () => {
      try {
        const pool = (db.client as any).pool;
        if (pool) {
          logger.debug('Database connection pool status', {
            totalConnections: pool.totalCount || 'unknown',
            idleConnections: pool.idleCount || 'unknown',
            pendingAcquires: pool.pendingAcquires?.length || 0,
          });
        }
      } catch (error: any) {
        logger.error('Error checking pool status', {
          error: error.message,
        });
      }
    },
    5 * 60 * 1000
  ); // Every 5 minutes
}

// Custom destroy function that cleans up the interval
// Note: We don't override db.destroy as it's read-only in newer Knex versions
// Instead, use destroyConnection() for graceful shutdown
async function cleanupAndDestroy(): Promise<void> {
  if (poolStatusInterval) {
    clearInterval(poolStatusInterval);
    poolStatusInterval = null;
  }
  await db.destroy();
}

/**
 * Get connection pool status
 */
export function getPoolStatus(): {
  total?: number;
  idle?: number;
  active?: number;
  waiting?: number;
} {
  try {
    const pool = (db.client as any).pool;
    if (pool) {
      return {
        total: pool.totalCount,
        idle: pool.idleCount,
        active: (pool.totalCount || 0) - (pool.idleCount || 0),
        waiting: pool.pendingAcquires?.length || 0,
      };
    }
  } catch (error: any) {
    logger.error('Error getting pool status', {
      error: error.message,
    });
  }
  return {};
}

/**
 * Test database connection
 * @returns Promise<boolean> - true if connection successful
 */
export async function testConnection(): Promise<boolean> {
  try {
    await db.raw('SELECT 1');
    return true;
  } catch (error: any) {
    logger.error('Database connection failed', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

/**
 * Close database connection
 * Should be called on application shutdown
 */
export async function closeConnection(): Promise<void> {
  try {
    // Check if db is initialized before attempting to close
    if (!db || typeof db.destroy !== 'function') {
      logger.warn('Database connection not initialized, skipping close');
      return;
    }
    
    logger.info('Closing database connection pool...');
    await cleanupAndDestroy();
    logger.info('Database connection pool closed successfully');
  } catch (error: any) {
    // In test environment, don't throw - just log
    if (process.env.NODE_ENV === 'test') {
      logger.warn('Error closing database connection in test environment (non-critical)', {
        error: error.message,
      });
      return;
    }
    
    logger.error('Error closing database connection', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}
