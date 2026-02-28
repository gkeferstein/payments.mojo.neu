/**
 * Cache Adapter
 * Provides a unified cache interface that automatically chooses between Redis and in-memory cache
 * based on availability and configuration
 */

import { logger } from '../logging/logger';
import { ICache, CacheStats } from './cache.interface';
import { RedisCache } from './redis-cache';
import { SimpleCache } from './simple-cache';

/**
 * Unified cache adapter that automatically falls back to in-memory cache
 * if Redis is unavailable
 */
class CacheAdapter implements ICache {
  private redisCache: RedisCache | null = null;
  private simpleCache: SimpleCache;
  private useRedis: boolean;

  constructor() {
    // Check if Redis should be used (default: try Redis if configured)
    const redisHost = process.env.REDIS_HOST;
    const redisPort = process.env.REDIS_PORT;
    const cacheType = process.env.CACHE_TYPE || 'auto'; // 'auto', 'redis', 'memory'

    this.useRedis = Boolean(
      cacheType === 'redis' || (cacheType === 'auto' && (redisHost || redisPort))
    );

    // Initialize in-memory cache as fallback
    const defaultTTL = parseInt(process.env.CACHE_DEFAULT_TTL_MS || '300000', 10);
    this.simpleCache = new SimpleCache(defaultTTL);

    // Try to initialize Redis if enabled
    if (this.useRedis) {
      try {
        this.redisCache = new RedisCache();
        logger.info('Cache adapter initialized with Redis support');
      } catch (error: any) {
        logger.warn('Failed to initialize Redis cache, using in-memory fallback', {
          error: error.message,
        });
        this.useRedis = false;
      }
    } else {
      logger.info('Cache adapter initialized with in-memory cache only');
    }
  }

  /**
   * Get value from cache (tries Redis first, falls back to memory)
   */
  async get<T>(key: string): Promise<T | null> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          return await this.redisCache.get<T>(key);
        } catch (error: any) {
          logger.warn('Redis GET failed, using memory fallback', { error: error.message, key });
        }
      }
    }

    // Fallback to in-memory cache
    return this.simpleCache.get<T>(key);
  }

  /**
   * Set value in cache (tries Redis first, falls back to memory)
   */
  async set<T>(key: string, value: T, ttl?: number, tags?: string[]): Promise<void> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          await this.redisCache.set<T>(key, value, ttl, tags);
          return;
        } catch (error: any) {
          logger.warn('Redis SET failed, using memory fallback', { error: error.message, key });
        }
      }
    }

    // Fallback to in-memory cache (tags not supported in SimpleCache)
    this.simpleCache.set(key, value, ttl);
  }

  /**
   * Delete a specific key
   */
  async delete(key: string): Promise<void> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          await this.redisCache.delete(key);
        } catch (error: any) {
          logger.warn('Redis DELETE failed, deleting from memory cache', { error: error.message });
        }
      }
    }

    // Also delete from memory cache
    this.simpleCache.delete(key);
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async deleteByPattern(pattern: string): Promise<number> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          return await this.redisCache.deleteByPattern(pattern);
        } catch (error: any) {
          logger.warn('Redis pattern delete failed', { error: error.message, pattern });
        }
      }
    }

    // Pattern deletion not supported in SimpleCache
    return 0;
  }

  /**
   * Invalidate all cache entries with a specific tag
   */
  async invalidateByTag(tag: string): Promise<number> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          return await this.redisCache.invalidateByTag(tag);
        } catch (error: any) {
          logger.warn('Redis tag invalidation failed', { error: error.message, tag });
        }
      }
    }

    // Tag-based invalidation not supported in SimpleCache
    return 0;
  }

  /**
   * Invalidate multiple tags at once
   */
  async invalidateByTags(tags: string[]): Promise<number> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          return await this.redisCache.invalidateByTags(tags);
        } catch (error: any) {
          logger.warn('Redis tags invalidation failed', { error: error.message });
        }
      }
    }

    return 0;
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          await this.redisCache.clear();
        } catch (error: any) {
          logger.warn('Redis clear failed, clearing memory cache', { error: error.message });
        }
      }
    }

    // Also clear memory cache
    this.simpleCache.clear();
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<CacheStats> {
    const memoryStats = this.simpleCache.getStats();

    if (this.useRedis && this.redisCache) {
      const isHealthy = await this.redisCache.isHealthy();
      if (isHealthy) {
        try {
          const redisStats = await this.redisCache.getStats();
          return {
            ...redisStats,
            total: redisStats.total + memoryStats.total,
            valid: redisStats.valid + memoryStats.valid,
          };
        } catch (error: any) {
          logger.warn('Failed to get Redis stats', { error: error.message });
        }
      }
    }

    return {
      ...memoryStats,
      hitRate: undefined,
      missRate: undefined,
      evictionRate: undefined,
    };
  }

  /**
   * Check if cache is healthy
   */
  async isHealthy(): Promise<boolean> {
    if (this.useRedis && this.redisCache) {
      return await this.redisCache.isHealthy();
    }

    // In-memory cache is always "healthy"
    return true;
  }

  /**
   * Gracefully disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.redisCache) {
      await this.redisCache.disconnect();
    }
  }
}

// Singleton instance
export const cache = new CacheAdapter();

// Re-export interface and types
export type { ICache, CacheStats, CacheEntry } from './cache.interface';
