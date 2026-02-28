/**
 * Query Performance Monitoring
 * Tracks database query performance and identifies slow queries
 */

import { logger } from '../logging/logger';

export interface QueryMetrics {
  sql: string;
  duration: number;
  timestamp: Date;
  bindings?: any[];
  error?: string;
}

class QueryPerformanceMonitor {
  private slowQueryThreshold: number;
  private queryHistory: QueryMetrics[] = [];
  private maxHistorySize: number = 1000;
  private slowQueries: QueryMetrics[] = [];
  private maxSlowQueries: number = 100;

  // Statistics
  private stats = {
    totalQueries: 0,
    totalDuration: 0,
    slowQueries: 0,
    errors: 0,
    avgDuration: 0,
    minDuration: Infinity,
    maxDuration: 0,
  };

  constructor(slowQueryThreshold: number = 100) {
    this.slowQueryThreshold = slowQueryThreshold;
  }

  /**
   * Record a query execution
   */
  recordQuery(sql: string, duration: number, bindings?: any[], error?: string): void {
    const query: QueryMetrics = {
      sql: this.sanitizeSql(sql),
      duration,
      timestamp: new Date(),
      bindings: bindings ? this.sanitizeBindings(bindings) : undefined,
      error,
    };

    // Update statistics
    this.stats.totalQueries++;
    this.stats.totalDuration += duration;
    this.stats.avgDuration = this.stats.totalDuration / this.stats.totalQueries;
    this.stats.minDuration = Math.min(this.stats.minDuration, duration);
    this.stats.maxDuration = Math.max(this.stats.maxDuration, duration);

    if (error) {
      this.stats.errors++;
    }

    // Track slow queries
    if (duration >= this.slowQueryThreshold) {
      this.stats.slowQueries++;
      this.slowQueries.push(query);
      if (this.slowQueries.length > this.maxSlowQueries) {
        this.slowQueries.shift(); // Remove oldest
      }

      logger.warn('Slow query detected', {
        duration: `${duration}ms`,
        threshold: `${this.slowQueryThreshold}ms`,
        sql: query.sql.substring(0, 200), // Limit SQL length in logs
      });
    }

    // Add to history
    this.queryHistory.push(query);
    if (this.queryHistory.length > this.maxHistorySize) {
      this.queryHistory.shift(); // Remove oldest
    }
  }

  /**
   * Get slow queries
   */
  getSlowQueries(limit: number = 10): QueryMetrics[] {
    return this.slowQueries
      .sort((a, b) => b.duration - a.duration)
      .slice(0, limit);
  }

  /**
   * Get query statistics
   */
  getStats() {
    return {
      ...this.stats,
      slowQueryThreshold: this.slowQueryThreshold,
      historySize: this.queryHistory.length,
      slowQueriesCount: this.slowQueries.length,
    };
  }

  /**
   * Get recent queries
   */
  getRecentQueries(limit: number = 50): QueryMetrics[] {
    return this.queryHistory.slice(-limit).reverse();
  }

  /**
   * Reset statistics
   */
  reset(): void {
    this.queryHistory = [];
    this.slowQueries = [];
    this.stats = {
      totalQueries: 0,
      totalDuration: 0,
      slowQueries: 0,
      errors: 0,
      avgDuration: 0,
      minDuration: Infinity,
      maxDuration: 0,
    };
  }

  /**
   * Sanitize SQL for logging (remove sensitive data)
   */
  private sanitizeSql(sql: string): string {
    // Remove potential sensitive patterns
    return sql
      .replace(/password\s*=\s*'[^']*'/gi, "password = '***'")
      .replace(/api[_-]?key\s*=\s*'[^']*'/gi, "api_key = '***'")
      .replace(/token\s*=\s*'[^']*'/gi, "token = '***'");
  }

  /**
   * Sanitize bindings for logging
   */
  private sanitizeBindings(bindings: any[]): any[] {
    return bindings.map((binding) => {
      if (typeof binding === 'string' && binding.length > 100) {
        return binding.substring(0, 100) + '...';
      }
      return binding;
    });
  }
}

// Singleton instance
export const queryPerformanceMonitor = new QueryPerformanceMonitor(
  parseInt(process.env.SLOW_QUERY_THRESHOLD_MS || '100', 10)
);




