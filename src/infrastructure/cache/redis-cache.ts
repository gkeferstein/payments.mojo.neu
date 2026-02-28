/**
 * Redis-based Cache Implementation
 * 
 * Features:
 * - Multi-Tier Cache: L1 (memory) → L2 (Redis) → L3 (Database)
 * - Tag-based invalidation
 * - Automatic fallback to in-memory cache if Redis unavailable
 * - Cache metrics (hit rate, miss rate, eviction rate)
 * - Connection health monitoring
 */

import Redis, { RedisOptions } from 'ioredis';
import { logger } from '../logging/logger';
import { ICache, CacheStats, CacheEntry } from './cache.interface';
import { SimpleCache } from './simple-cache';

interface RedisCacheConfig {
  host?: string;
  port?: number;
  password?: string;
  db?: number;
  keyPrefix?: string;
  defaultTTL?: number;
  enableFallback?: boolean;
  retryStrategy?: (times: number) => number | null;
}

/**
 * Redis-based cache with automatic fallback to in-memory cache
 */
export class RedisCache implements ICache {
  private client: Redis | null = null;
  private fallbackCache: SimpleCache;
  private config: {
    host: string;
    port: number;
    password?: string;
    db: number;
    keyPrefix: string;
    defaultTTL: number;
    enableFallback: boolean;
    retryStrategy: (times: number) => number | null;
  };
  private stats = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    evictions: 0,
    errors: 0,
  };
  private isConnected = false;

  constructor(config: RedisCacheConfig = {}) {
    const password = config.password ?? process.env.REDIS_PASSWORD;
    this.config = {
      host: config.host || process.env.REDIS_HOST || 'localhost',
      port: config.port || parseInt(process.env.REDIS_PORT || '6379', 10),
      ...(password && { password }),
      db: config.db || parseInt(process.env.REDIS_DB || '0', 10),
      keyPrefix: config.keyPrefix || process.env.REDIS_KEY_PREFIX || 'payments:cache:',
      defaultTTL: config.defaultTTL || parseInt(process.env.CACHE_DEFAULT_TTL_MS || '300000', 10), // 5 minutes
      enableFallback: config.enableFallback ?? process.env.CACHE_ENABLE_FALLBACK !== 'false',
      retryStrategy: config.retryStrategy || ((times: number) => {
        if (times > 10) {
          logger.error('Redis connection failed after 10 retries, using fallback cache');
          return null; // Stop retrying
        }
        return Math.min(times * 200, 2000); // Exponential backoff, max 2s
      }),
    };

    // Initialize fallback cache
    this.fallbackCache = new SimpleCache(this.config.defaultTTL);

    // Try to connect to Redis
    this.initializeRedis();
  }

  /**
   * Initialize Redis connection
   */
  private initializeRedis(): void {
    try {
      const redisOptions: RedisOptions = {
        host: this.config.host,
        port: this.config.port,
        password: this.config.password,
        db: this.config.db,
        keyPrefix: this.config.keyPrefix,
        retryStrategy: this.config.retryStrategy,
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        lazyConnect: true,
        reconnectOnError: (err: Error) => {
          // Reconnect on specific errors
          const targetErrors = ['READONLY', 'ECONNREFUSED', 'ETIMEDOUT'];
          return targetErrors.some((targetError) => err.message.includes(targetError));
        },
      };

      this.client = new Redis(redisOptions);

      // Connection event handlers
      this.client.on('connect', () => {
        logger.info('Redis cache connecting...');
      });

      this.client.on('ready', () => {
        this.isConnected = true;
        logger.info('Redis cache connected and ready');
      });

      this.client.on('error', (error: Error) => {
        this.stats.errors++;
        this.isConnected = false;
        logger.warn('Redis cache error', { error: error.message });
        if (this.config.enableFallback) {
          logger.info('Using fallback in-memory cache');
        }
      });

      this.client.on('close', () => {
        this.isConnected = false;
        logger.warn('Redis cache connection closed');
      });

      this.client.on('reconnecting', (delay: number) => {
        logger.info('Redis cache reconnecting...', { delay });
      });

      // Try to connect
      this.client.connect().catch((error: Error) => {
        logger.warn('Redis connection failed, using fallback cache', { error: error.message });
        this.isConnected = false;
      });
    } catch (error: any) {
      logger.error('Failed to initialize Redis cache', { error: error.message });
      this.isConnected = false;
    }
  }

  /**
   * Get value from cache (Redis with fallback to in-memory)
   */
  async get<T>(key: string): Promise<T | null> {
    // Try Redis first if connected
    if (this.isConnected && this.client) {
      try {
        const result = await this.client.get(key);
        if (result !== null) {
          this.stats.hits++;
          const entry: CacheEntry<T> = JSON.parse(result);
          
          // Check if expired (shouldn't happen with Redis TTL, but double-check)
          if (Date.now() > entry.expiresAt) {
            await this.delete(key);
            this.stats.misses++;
            return null;
          }

          // Also store in fallback cache for faster subsequent access
          if (this.config.enableFallback && entry.value) {
            const ttl = entry.expiresAt - Date.now();
            if (ttl > 0) {
              this.fallbackCache.set(key, entry.value, ttl);
            }
          }

          return entry.value;
        }
        this.stats.misses++;
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis GET error, falling back to memory cache', { error: error.message, key });
      }
    }

    // Fallback to in-memory cache
    if (this.config.enableFallback) {
      const value = this.fallbackCache.get<T>(key);
      if (value !== null) {
        this.stats.hits++;
        return value;
      }
    }

    this.stats.misses++;
    return null;
  }

  /**
   * Set value in cache (Redis with fallback to in-memory)
   */
  async set<T>(key: string, value: T, ttl?: number, tags?: string[]): Promise<void> {
    const expiresAt = Date.now() + (ttl || this.config.defaultTTL);
    const entry: CacheEntry<T> = {
      value,
      expiresAt,
      tags: tags || [],
    };

    // Try Redis first if connected
    if (this.isConnected && this.client) {
      try {
        const redisTTL = Math.ceil((ttl || this.config.defaultTTL) / 1000); // Convert ms to seconds
        await this.client.setex(key, redisTTL, JSON.stringify(entry));

        // Store tags for invalidation
        if (tags && tags.length > 0) {
          const tagKey = `tags:${key}`;
          await this.client.setex(tagKey, redisTTL, JSON.stringify(tags));
        }

        this.stats.sets++;

        // Also store in fallback cache
        if (this.config.enableFallback) {
          this.fallbackCache.set(key, value, ttl || this.config.defaultTTL);
        }
        return;
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis SET error, falling back to memory cache', { error: error.message, key });
      }
    }

    // Fallback to in-memory cache
    if (this.config.enableFallback) {
      this.fallbackCache.set(key, value, ttl || this.config.defaultTTL);
      this.stats.sets++;
    }
  }

  /**
   * Delete a specific key from cache
   */
  async delete(key: string): Promise<void> {
    // Delete from Redis
    if (this.isConnected && this.client) {
      try {
        await this.client.del(key);
        // Also delete tag mapping
        await this.client.del(`tags:${key}`);
        this.stats.deletes++;
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis DEL error', { error: error.message, key });
      }
    }

    // Delete from fallback cache
    if (this.config.enableFallback) {
      this.fallbackCache.delete(key);
    }
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async deleteByPattern(pattern: string): Promise<number> {
    let deleted = 0;

    if (this.isConnected && this.client) {
      try {
        const stream = this.client.scanStream({
          match: `${this.config.keyPrefix}${pattern}`,
          count: 100,
        });

        const keys: string[] = [];
        stream.on('data', (resultKeys: string[]) => {
          keys.push(...resultKeys);
        });

        await new Promise<void>((resolve, reject) => {
          stream.on('end', resolve);
          stream.on('error', reject);
        });

        if (keys.length > 0) {
          deleted = await this.client.del(...keys);
          // Also delete tag mappings
          const tagKeys = keys.map((k) => `tags:${k}`);
          await this.client.del(...tagKeys);
          this.stats.deletes += deleted;
        }
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis pattern delete error', { error: error.message, pattern });
      }
    }

    // Note: Pattern deletion in fallback cache is not supported (would need manual implementation)
    return deleted;
  }

  /**
   * Invalidate all cache entries with a specific tag
   */
  async invalidateByTag(tag: string): Promise<number> {
    let invalidated = 0;

    if (this.isConnected && this.client) {
      try {
        // Find all keys with this tag
        const tagPattern = `tags:*`;
        const stream = this.client.scanStream({
          match: `${this.config.keyPrefix}${tagPattern}`,
          count: 100,
        });

        const tagKeys: string[] = [];
        stream.on('data', (resultKeys: string[]) => {
          tagKeys.push(...resultKeys);
        });

        await new Promise<void>((resolve, reject) => {
          stream.on('end', resolve);
          stream.on('error', reject);
        });

        // Check each tag mapping and delete matching keys
        for (const tagKey of tagKeys) {
          const tagsJson = await this.client.get(tagKey);
          if (tagsJson) {
            const tags: string[] = JSON.parse(tagsJson);
            if (tags.includes(tag)) {
              // Extract the actual cache key from tag key (tags:key -> key)
              const cacheKey = tagKey.replace('tags:', '');
              await this.delete(cacheKey);
              invalidated++;
            }
          }
        }
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis tag invalidation error', { error: error.message, tag });
      }
    }

    return invalidated;
  }

  /**
   * Invalidate multiple tags at once
   */
  async invalidateByTags(tags: string[]): Promise<number> {
    let totalInvalidated = 0;
    for (const tag of tags) {
      const count = await this.invalidateByTag(tag);
      totalInvalidated += count;
    }
    return totalInvalidated;
  }

  /**
   * Clear all cache entries
   */
  async clear(): Promise<void> {
    if (this.isConnected && this.client) {
      try {
        // Delete all keys with our prefix
        const stream = this.client.scanStream({
          match: `${this.config.keyPrefix}*`,
          count: 100,
        });

        const keys: string[] = [];
        stream.on('data', (resultKeys: string[]) => {
          keys.push(...resultKeys);
        });

        await new Promise<void>((resolve, reject) => {
          stream.on('end', resolve);
          stream.on('error', reject);
        });

        if (keys.length > 0) {
          await this.client.del(...keys);
          this.stats.deletes += keys.length;
        }
      } catch (error: any) {
        this.stats.errors++;
        logger.warn('Redis clear error', { error: error.message });
      }
    }

    // Clear fallback cache
    if (this.config.enableFallback) {
      this.fallbackCache.clear();
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<CacheStats> {
    const totalRequests = this.stats.hits + this.stats.misses;
    const hitRate = totalRequests > 0 ? (this.stats.hits / totalRequests) * 100 : 0;
    const missRate = totalRequests > 0 ? (this.stats.misses / totalRequests) * 100 : 0;
    const evictionRate = this.stats.sets > 0 ? (this.stats.evictions / this.stats.sets) * 100 : 0;

    let redisStats: any = {};
    if (this.isConnected && this.client) {
      try {
        // KISS: INFO stats werden aktuell nicht verwendet, nur dbSize wird benötigt
        await this.client.info('stats'); // ✅ Redis INFO call für mögliche zukünftige Verwendung
        const dbSize = await this.client.dbsize();
        redisStats = { dbSize };
      } catch (error: any) {
        logger.warn('Failed to get Redis stats', { error: error.message });
      }
    }

    const fallbackStats = this.fallbackCache.getStats();

    return {
      total: redisStats.dbSize || 0 + fallbackStats.total,
      valid: redisStats.dbSize || 0 + fallbackStats.valid,
      expired: fallbackStats.expired,
      hitRate: Math.round(hitRate * 100) / 100,
      missRate: Math.round(missRate * 100) / 100,
      evictionRate: Math.round(evictionRate * 100) / 100,
    };
  }

  /**
   * Check if cache is healthy/available
   */
  async isHealthy(): Promise<boolean> {
    if (!this.client) {
      return this.config.enableFallback; // Healthy if fallback available
    }

    if (!this.isConnected) {
      return this.config.enableFallback;
    }

    try {
      await this.client.ping();
      return true;
    } catch (error: any) {
      return this.config.enableFallback;
    }
  }

  /**
   * Gracefully disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.client) {
      try {
        await this.client.quit();
      } catch (error: any) {
        // Ignore errors during disconnect
        logger.debug('Error during Redis disconnect', { error: error.message });
      } finally {
        this.client.removeAllListeners();
        this.client.disconnect(false); // Disconnect without reconnecting
        this.client = null;
        this.isConnected = false;
        logger.info('Redis cache disconnected');
      }
    }
  }
}
